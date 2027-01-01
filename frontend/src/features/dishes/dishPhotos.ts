import type { PhotoSource } from '@/features/legal/photoCredits'

/**
 * Photos of the cooked dishes, by dish. Other people took them and let everybody use them; /photo-credits names them
 * all. A dish that is not here shows our own basket with its vegetables, never the photo of another dish. How to add
 * one: docs/IMAGES.md.
 */
export const DISH_PHOTOS: Readonly<Partial<Record<string, PhotoSource>>> = {
  pohe: {
    author: 'Zoshua Colah',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/_yxndM0wO8c',
  },
  'batata-bhaji': {
    author: 'Anil Sharma',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/VhKL_ftnDTw',
  },
  'pav-bhaji': {
    author: 'Pavan Reddy',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/QOvGLUTeOx0',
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
    author: 'Kanwardeep Kaur',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/jTv_cWxEtFs',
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
    author: 'Nisha Ramesh',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/Q5mPPGld5Zk',
  },
  'tomato-soup': {
    author: 'Max Griss',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/xVgE_mCA8fk',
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
    author: 'Zoshua Colah',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/mt5uiK-PAD4',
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
    author: 'herry shani',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/MVMohJBieo4',
  },
  'moong-salad': {
    author: 'Sumeet B',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/RBZOEB_Ea4s',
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
  pithla: {
    author: 'Om Bankar',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Pithla_NMM_Soc_Thane_Maharashtra_01.jpg',
  },
  zunka: {
    author: 'Dheerajk88',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Zunka_from_Maharashtra.JPG',
  },
  'misal-pav': {
    author: 'clay',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/p7CUs0McO6I',
  },
  'sabudana-khichdi': {
    author: 'VD Photography',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/K2uum0oLnZ0',
  },
  'sabudana-vada': {
    author: 'Archana Joshi',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Sabudana_vada.JPG',
  },
  thalipeeth: {
    author: 'ShashiBellamkonda',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
    source: 'https://www.flickr.com/photos/35899785@N00/5990839628',
  },
  'alu-vadi': {
    author: 'Sharvarism',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Crispy_Alu_Vadi_from_my_Kitchen,_Pune,_Maharashtra.jpg',
  },
  dodka: {
    author: 'Mdsmds0',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Turai_ki_Sabzi_(Ridge_Gourd_Curry).JPG',
  },
  bhopla: {
    author: 'Mdsmds0',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Pumpkin_Curry_(Kaddu_Ki_Sabzi).JPG',
  },
  kelphul: {
    author: 'Yakshitha',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Banana_Flower_curry.jpg',
  },
  solkadhi: {
    author: 'Kashmira3091',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Solkadhi.jpg',
  },
  phanas: {
    author: 'Vis M',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Jackfruit_curry_2023.jpg',
  },
  'bharli-bhendi': {
    author: 'Sonia Goyal Jaipur',
    licence: 'CC BY-SA 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/2.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Stuffed_Okra_Recipe_From_Indian_Cuisine_By_Sonia_Goyal.jpg',
  },
  'mixed-usal': {
    author: 'rovingI',
    licence: 'CC BY 2.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Mixed_sprouts_(1604752427).jpg',
  },
  'steamed-corn': {
    author: 'Daderot',
    licence: 'CC0',
    licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en',
    source: 'https://commons.wikimedia.org/wiki/File:Corn_kernels_in_bowl_-_Massachusetts.jpg',
  },
  'steamed-ratale': {
    author: 'Sannidhishetty',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Boiled_Sweet_Potato.jpg',
  },
  'dadpe-pohe': {
    author: 'सुबोध कुलकर्णी',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Lawlele_pohe3-Belgaum-Karnataka.jpg',
  },
  'bhopla-soup': {
    author: 'Cala',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/w6ftFbPCs9I',
  },
  'corn-soup': {
    author: 'Zayed Ahmed Zadu',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/Fzh1okskWTQ',
  },
  'chana-chaat': {
    author: 'Zoshua Colah',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/DHiil-gDSLA',
  },
  'kobi-pachadi': {
    author: 'Mario Raj',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/UhwdAcjk_zo',
  },
  'lemon-sharbat': {
    author: 'Francesca Hotchin',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/p5EiqkBYIEE',
  },
  'steamed-broccoli': {
    author: 'Tyrrell Fitness And Nutrition',
    licence: 'Unsplash',
    licenceUrl: 'https://unsplash.com/license',
    source: 'https://unsplash.com/photos/jSQxj-Ug0H8',
  },
  'kothimbir-vadi': {
    author: 'Hrishikesh',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Kothimbir_Wadi_1.jpg',
  },
  'tomato-saar': {
    author: 'Miansari66',
    licence: 'Public domain',
    licenceUrl: 'https://commons.wikimedia.org/wiki/File:Rasam_Hot.JPG',
    source: 'https://commons.wikimedia.org/wiki/File:Rasam_Hot.JPG',
  },
  'mung-usal': {
    author: 'Darekarpmanali',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Moong_usal_misal_pav.jpg',
  },
  'shev-bhaji': {
    author: 'Rahul Patil',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Shev_Bhaaji.JPG',
  },
  'shevga-amti': {
    author: 'Booradleyp1',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Sambar_(drumstick).jpg',
  },
  'moong-dhirde': {
    author: 'Radhikamprabhu82',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Grean_gram_dosa.jpg',
  },
  panhe: {
    author: 'Rahul Patil',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Aam_Panna_(Kairi_cha_Panha).JPG',
  },
  'vangi-bhat': {
    author: 'Sapanabehl',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Aubergine_rce.png',
  },
  'khamang-kakdi': {
    author: 'Pamri',
    licence: 'Public domain',
    licenceUrl: 'https://commons.wikimedia.org/wiki/File:Cucumber_kosambri.jpg',
    source: 'https://commons.wikimedia.org/wiki/File:Cucumber_kosambri.jpg',
  },
  upvas: {
    author: 'Phadke09',
    licence: 'CC BY-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0',
    source:
      'https://commons.wikimedia.org/wiki/File:Sweet_Potato_Delicacy-_Homemade_-_Maharashtra.jpg',
  },
}

export const dishPhotoUrl = (id: string, size: 'small' | 'big') =>
  size === 'big' ? `/dishes/${id}.webp` : `/dishes/small/${id}.webp`
