# TazaTokri Vegetable Image Inventory (`public/vegetables/<slug>.jpg`)

Every vegetable image must be self-hosted at `public/vegetables/<slug>.jpg` (**square `600x600` JPEG**, target size **<= 80 KB / < 100 KB**) with clean warm-cream `#FAF8F2` studio product presentation and accurate metadata before shipping.

- **Current photo coverage:** `78 / 80`. The first 36 are studio pictures. The 39 market vegetables added on 26 Dec 2026 are free photos from Wikimedia Commons, cropped to a square; the ones with a white background got the shop's cream background. Without a photo, `<VegetableImage />` shows the line drawing.
- **Credit:** many of these licences ask for the photographer's name. The app shows it at `/photo-credits`; the list is `src/features/legal/photoCredits.ts`. A cropped photo under CC BY-SA stays under CC BY-SA.
- **Better photos:** a photo taken in our own shop is always the best one (see `PHOTO_GUIDE.md`). Replace the file, run `npm run images:small`, and change its row here and in `photoCredits.ts`.
- **Presentation:** `<VegetableImage />` enforces a uniform `1:1` square `aspect-square` container (`object-cover object-center`), localized alt text, and category-washed SVG fallback illustrations (`src/components/VegetablePlaceholder.tsx`).
- **Verification:** Run `npm run check:images` after adding or updating any file.

---

## Inventory (80 Vegetables)

| # | Slug | Display Name | Status | Source | Author | Source URL | Licence | Date Added | Reviewed by Owner |
|---:|---|---|---|---|---|---|---|---|---|
| 1 | `amaranth` | Amaranth (Math) | photo | Studio Render (image-generator) | Antigravity Studio | local:amaranth.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 2 | `beetroot` | Beetroot | photo | Studio Render (image-generator) | Antigravity Studio | local:beetroot.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 3 | `bitter-gourd` | Bitter Gourd (Karela) | photo | Studio Render (image-generator) | Antigravity Studio | local:bitter-gourd.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 4 | `bottle-gourd` | Bottle Gourd (Dudhi) | photo | Studio Render (image-generator) | Antigravity Studio | local:bottle-gourd.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 5 | `brinjal` | Brinjal (Vangi) | photo | Studio Render (image-generator) | Antigravity Studio | local:brinjal.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 6 | `cabbage` | Cabbage | photo | Studio Render (image-generator) | Antigravity Studio | local:cabbage.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 7 | `capsicum` | Capsicum | photo | Studio Render (image-generator) | Antigravity Studio | local:capsicum.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 8 | `carrot` | Carrot (Gajar) | photo | Studio Render (image-generator) | Antigravity Studio | local:carrot.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 9 | `cauliflower` | Cauliflower | photo | Studio Render (image-generator) | Antigravity Studio | local:cauliflower.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 10 | `cluster-beans` | Cluster Beans (Gawar) | photo | Studio Render (image-generator) | Antigravity Studio | local:cluster-beans.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 11 | `cucumber` | Cucumber | photo | Studio Render (image-generator) | Antigravity Studio | local:cucumber.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 12 | `curry-leaves` | Curry Leaves | photo | Studio Render (image-generator) | Antigravity Studio | local:curry-leaves.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 13 | `dill-leaves` | Dill Leaves (Shepu) | photo | Studio Render (image-generator) | Antigravity Studio | local:dill-leaves.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 14 | `drumstick` | Drumstick (Shevga) | photo | Studio Render (image-generator) | Antigravity Studio | local:drumstick.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 15 | `fenugreek` | Fenugreek (Methi) | photo | Studio Render (image-generator) | Antigravity Studio | local:fenugreek.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 16 | `french-beans` | French Beans | photo | Studio Render (image-generator) | Antigravity Studio | local:french-beans.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 17 | `fresh-coriander` | Fresh Coriander | photo | Studio Render (image-generator) | Antigravity Studio | local:fresh-coriander.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 18 | `garlic` | Garlic (Lasun) | photo | Studio Render (image-generator) | Antigravity Studio | local:garlic.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 19 | `ginger` | Ginger (Ale) | photo | Studio Render (image-generator) | Antigravity Studio | local:ginger.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 20 | `green-chilli` | Green Chilli (Mirchi) | photo | Studio Render (image-generator) | Antigravity Studio | local:green-chilli.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 21 | `green-peas` | Green Peas (Matar) | photo | Studio Render (image-generator) | Antigravity Studio | local:green-peas.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 22 | `lemon` | Lemon (Limbu) | photo | Studio Render (image-generator) | Antigravity Studio | local:lemon.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 23 | `mint` | Mint (Pudina) | photo | Studio Render (image-generator) | Antigravity Studio | local:mint.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 24 | `okra` | Okra (Bhendi) | photo | Studio Render (image-generator) | Antigravity Studio | local:okra.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 25 | `onion` | Onion (Kanda) | photo | Studio Render (image-generator) | Antigravity Studio | local:onion.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 26 | `potato` | Potato (Batata) | photo | Studio Render (image-generator) | Antigravity Studio | local:potato.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 27 | `pumpkin` | Pumpkin (Bhopla) | photo | Studio Render (image-generator) | Antigravity Studio | local:pumpkin.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 28 | `radish` | Radish (Mula) | photo | Studio Render (image-generator) | Antigravity Studio | local:radish.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 29 | `raw-banana` | Raw Banana (Kaccha Kela) | photo | Studio Render (image-generator) | Antigravity Studio | local:raw-banana.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 30 | `ridge-gourd` | Ridge Gourd (Dodka) | photo | Studio Render (image-generator) | Antigravity Studio | local:ridge-gourd.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 31 | `spinach` | Spinach (Palak) | photo | Studio Render (image-generator) | Antigravity Studio | local:spinach.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 32 | `spring-onion` | Spring Onion | photo | Studio Render (image-generator) | Antigravity Studio | local:spring-onion.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 33 | `sweet-corn` | Sweet Corn | photo | Studio Render (image-generator) | Antigravity Studio | local:sweet-corn.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 34 | `sweet-potato` | Sweet Potato (Ratale) | photo | Studio Render (image-generator) | Antigravity Studio | local:sweet-potato.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 35 | `tomato` | Tomato | photo | Studio Render (image-generator) | Antigravity Studio | local:tomato.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 36 | `yam` | Yam (Suran) | photo | Studio Render (image-generator) | Antigravity Studio | local:yam.jpg | Project Studio Asset (Commercial Web Use) | 2026-11-17 | no |
| 37 | `colocasia-leaves` | Colocasia Leaves (Aluchi Pane) | photo | Wikimedia Commons (cropped) | Wildfeuer | https://commons.wikimedia.org/wiki/File:2006-10-22Colocasia01.jpg | CC BY 2.5 | 2026-12-26 | no |
| 38 | `sorrel-leaves` | Sorrel Leaves (Chuka) | illustration | - | - | - | - | - | - |
| 39 | `gongura` | Gongura (Ambadi) | photo | Wikimedia Commons (cropped) | Gpics | https://commons.wikimedia.org/wiki/File:Guntur_Gongura1.jpg | CC BY-SA 3.0 | 2026-12-26 | no |
| 40 | `mustard-leaves` | Mustard Leaves (Sarson) | photo | Wikimedia Commons (cropped) | thebittenword.com | https://commons.wikimedia.org/wiki/File:Mustardgreensraw.jpg | CC BY 2.0 | 2026-12-26 | no |
| 41 | `bathua` | Bathua (Chakvat) | photo | Wikimedia Commons (cropped) | NY State IPM Program at Cornell University | https://commons.wikimedia.org/wiki/File:Chenopodium_album_-_leaves,_flower_bud_(18839195805).jpg | CC BY 2.0 | 2026-12-26 | no |
| 42 | `purslane` | Purslane (Ghol) | photo | Wikimedia Commons (cropped) | Harry Rose | https://commons.wikimedia.org/wiki/File:Portulaca_oleracea_leaf1_(17348847701).jpg | CC BY 2.0 | 2026-12-26 | no |
| 43 | `green-garlic` | Green Garlic | photo | Wikimedia Commons (cropped) | 경빈마마 | https://commons.wikimedia.org/wiki/File:Green_garlic_2.jpg | CC BY 4.0 | 2026-12-26 | no |
| 44 | `lettuce` | Lettuce | photo | Wikimedia Commons (cropped) | Rainer Zenz | https://commons.wikimedia.org/wiki/File:Romaine_lettuce.jpg | CC BY-SA 3.0 | 2026-12-26 | no |
| 45 | `ivy-gourd` | Ivy Gourd (Tondli) | photo | Wikimedia Commons (cropped) | Rumi Borah~aswiki | https://commons.wikimedia.org/wiki/File:Ivy_gourd_of_Dhakuakhana.jpg | CC BY 4.0 | 2026-12-26 | no |
| 46 | `pointed-gourd` | Pointed Gourd (Parval) | photo | Wikimedia Commons (cropped) | Rocky Masum | https://commons.wikimedia.org/wiki/File:Trichosanthes_dioica_(fruit).jpg | CC BY-SA 4.0 | 2026-12-26 | no |
| 47 | `snake-gourd` | Snake Gourd (Padwal) | photo | Wikimedia Commons (cropped) | Akasharc1995 | https://commons.wikimedia.org/wiki/File:Snake_gourd_freshly_harvested.jpg | CC BY-SA 4.0 | 2026-12-26 | no |
| 48 | `sponge-gourd` | Sponge Gourd (Ghosale) | photo | Wikimedia Commons (cropped) | Salim_Khandoker | https://commons.wikimedia.org/wiki/File:Sponge_gourd_of_Bangladesh.jpg | CC BY-SA 3.0 | 2026-12-26 | no |
| 49 | `round-gourd` | Round Gourd (Dhemse) | photo | Wikimedia Commons (cropped) | Fructibus | https://commons.wikimedia.org/wiki/File:Tindas_2017_D6.jpg | CC0 | 2026-12-26 | no |
| 50 | `ash-gourd` | Ash Gourd (Kohala) | photo | Wikimedia Commons (cropped) | GTSPACE | https://commons.wikimedia.org/wiki/File:%E1%80%80%E1%80%BB%E1%80%B1%E1%80%AC%E1%80%80%E1%80%BA%E1%80%96%E1%80%9B%E1%80%AF%E1%80%B6%E1%80%9E%E1%80%AE%E1%80%B8.jpg | CC0 | 2026-12-26 | no |
| 51 | `spiny-gourd` | Spiny Gourd (Kartoli) | photo | Wikimedia Commons (cropped) | Bhaskaranaidu | https://commons.wikimedia.org/wiki/File:Aakaakara_kaayalu.JPG | CC BY-SA 3.0 | 2026-12-26 | no |
| 52 | `long-beans` | Long Beans (Chavli) | photo | Wikimedia Commons (cropped) | Vis M | https://commons.wikimedia.org/wiki/File:Achinga_-_asparagus_bean.jpg | CC BY-SA 4.0 | 2026-12-26 | no |
| 53 | `flat-beans` | Flat Beans (Ghevda) | photo | Wikimedia Commons (cropped) | Caduser2003 | https://commons.wikimedia.org/wiki/File:Amarakka-001.jpg | CC BY-SA 2.5 | 2026-12-26 | no |
| 54 | `double-beans` | Double Beans | photo | Wikimedia Commons (cropped) | দিব্য দত্ত | https://commons.wikimedia.org/wiki/File:Lima_bean_(Assam).jpg | CC BY-SA 4.0 | 2027-01-03 | no |
| 55 | `kohlrabi` | Kohlrabi (Navalkol) | photo | Wikimedia Commons (cropped) | IgorCalzone1 | https://commons.wikimedia.org/wiki/File:Kohlrabi_IMG_20220618_162716.jpg | CC BY-SA 4.0 | 2026-12-26 | no |
| 56 | `broccoli` | Broccoli | photo | Unsplash (cropped) | Katherine Jenswold | https://unsplash.com/photos/TL6bTnQWMbk | Unsplash | 2026-12-30 | no |
| 57 | `red-cabbage` | Red Cabbage | photo | Wikimedia Commons (cropped) | Agência Brasília | https://commons.wikimedia.org/wiki/File:Agricultura_familiar_fornece_alimentos_a_669_escolas_da_rede_p%C3%BAblica_do_DF_(52419247374).jpg | CC BY 2.0 | 2026-12-26 | no |
| 58 | `button-mushroom` | Button Mushroom | photo | Unsplash (cropped) | Waldemar Brandt | https://unsplash.com/photos/Ql9oYxramg0 | Unsplash | 2026-12-30 | no |
| 59 | `baby-corn` | Baby Corn | photo | Wikimedia Commons (cropped) | Quinn Dombrowski | https://commons.wikimedia.org/wiki/File:Baby_corn_1.jpg | CC BY-SA 2.0 | 2026-12-26 | no |
| 60 | `zucchini` | Zucchini | photo | Wikimedia Commons (cropped) | Evan-Amos | https://commons.wikimedia.org/wiki/File:Zucchini-Whole.jpg | Public domain | 2026-12-26 | no |
| 61 | `red-capsicum` | Red Capsicum | photo | Wikimedia Commons (cropped) | Fructibus | https://commons.wikimedia.org/wiki/File:Two_red_bell_peppers_2017_A.jpg | CC0 | 2026-12-26 | no |
| 62 | `yellow-capsicum` | Yellow Capsicum | photo | Wikimedia Commons (cropped) | Sharunas Jurevic | https://commons.wikimedia.org/wiki/File:Yellow_Bell_Pepper_(5572058294).jpg | CC BY 2.0 | 2026-12-26 | no |
| 63 | `bajji-chilli` | Bajji Chilli (Bhavnagri) | photo | Wikimedia Commons (cropped) | Narek75 | https://commons.wikimedia.org/wiki/File:Banana_Peppers_(Armenia).jpg | CC BY-SA 4.0 | 2026-12-26 | no |
| 64 | `cherry-tomato` | Cherry Tomato | photo | Wikimedia Commons (cropped) | Luc Viatour | https://commons.wikimedia.org/wiki/File:Tomates_cerises_Luc_Viatour.jpg | CC BY-SA 3.0 | 2026-12-26 | no |
| 65 | `raw-mango` | Raw Mango (Kairi) | photo | Unsplash (cropped) | Derrick Sumpter Jr | https://unsplash.com/photos/FVBq1HsVOpY | Unsplash | 2026-12-30 | no |
| 66 | `raw-papaya` | Raw Papaya | photo | Wikimedia Commons (cropped) | Forest & Kim Starr | https://commons.wikimedia.org/wiki/File:Starr_080608-7452_Carica_papaya.jpg | CC BY 3.0 | 2026-12-26 | no |
| 67 | `raw-jackfruit` | Raw Jackfruit (Phanas) | photo | Unsplash (cropped) | Michaela Böhm (Římáková) | https://unsplash.com/photos/GttikZDR1Oc | Unsplash | 2026-12-30 | no |
| 68 | `amla` | Amla (Avla) | photo | Wikimedia Commons (cropped) | Suyash.dwivedi | https://commons.wikimedia.org/wiki/File:Amala_in_Madhya_Pradesh_2.jpg | CC BY-SA 4.0 | 2026-12-26 | no |
| 69 | `green-chickpeas` | Green Chickpeas (Harbhara) | photo | Wikimedia Commons (cropped) | Eitan Ferman | https://commons.wikimedia.org/wiki/File:Chickpea_pods.jpg | Public domain | 2026-12-26 | no |
| 70 | `pigeon-pea-pods` | Pigeon Pea Pods (Tur) | photo | Wikimedia Commons (cropped) | Filo gèn' | https://commons.wikimedia.org/wiki/File:Cajanus_cajan_Leaf,_flowers_and_fruits.png | CC BY-SA 4.0 | 2026-12-26 | no |
| 71 | `groundnut-pods` | Groundnut Pods | photo | Wikimedia Commons (cropped) | TorbeyCharbel | https://commons.wikimedia.org/wiki/File:Peanuts_in_their_shells.jpg | CC BY 4.0 | 2026-12-26 | no |
| 72 | `coconut` | Coconut (Naral) | photo | Unsplash (cropped) | Louis Hansel | https://unsplash.com/photos/WUMxEBWvE64 | Unsplash | 2026-12-30 | no |
| 73 | `banana-flower` | Banana Flower (Kelphul) | photo | Wikimedia Commons (cropped) | စာကလေး SarKaLay | https://commons.wikimedia.org/wiki/File:A_banana_flower,a_banana_blossom_or_banana_heart.jpg | CC0 | 2026-12-26 | no |
| 74 | `colocasia-root` | Colocasia Root (Arvi) | photo | Wikimedia Commons (cropped) | စာကလေး | https://commons.wikimedia.org/wiki/File:%E1%80%95%E1%80%AD%E1%80%94%E1%80%BA%E1%80%B8%E1%80%A5.jpg | CC0 | 2026-12-26 | no |
| 75 | `turnip` | Turnip (Shalgam) | photo | Unsplash (cropped) | Vanessa Bucceri | https://unsplash.com/photos/jzqyx7vfmpI | Unsplash | 2026-12-30 | no |
| 76 | `fresh-turmeric` | Fresh Turmeric | photo | Wikimedia Commons (cropped) | Simon A. Eugster | https://commons.wikimedia.org/wiki/File:Curcuma_longa_roots.jpg | CC BY-SA 3.0 | 2026-12-26 | no |
| 77 | `sprouted-moong` | Sprouted Moong | photo | Wikimedia Commons (cropped) | Lucianne | https://commons.wikimedia.org/wiki/File:Sprouted_mung_beans.jpg | CC BY-SA 3.0 | 2026-12-28 | no |
| 78 | `sprouted-matki` | Sprouted Matki | illustration | - | - | - | - | - | - |
| 79 | `sprouted-chana` | Sprouted Chana | photo | Wikimedia Commons (cropped) | Bhaskaranaidu | https://commons.wikimedia.org/wiki/File:Sanagalu_27.11.13._(67).JPG | CC BY-SA 3.0 | 2026-12-28 | no |
| 80 | `mixed-sprouts` | Mixed Sprouts | photo | Wikimedia Commons (cropped) | Atelier Joly | https://commons.wikimedia.org/wiki/File:Organic_mixed_beans_shoots.jpg | CC BY-SA 3.0 | 2026-12-28 | no |

---

## Allowed Values & Field Rules

- **Status:** `illustration` (placeholder shown) or `photo` (JPEG file present at `public/vegetables/<slug>.jpg`).
- **Source:** `own`, `Studio Render (image-generator)`, `Wikimedia Commons`, `Pexels`, `Unsplash`, or `Pixabay` (or `-` when `illustration`).

## Phone-size copies

`public/vegetables/small/` holds a 400 px copy of every photo, so phones download less. After adding or
replacing a photo run `npm run images:small`; `npm run check:images` reports a missing copy.

---

## Photos of cooked dishes (`public/dishes/<id>.webp`)

These are the photos that come with the app. The owner's own photo (Products › Photos › Dishes, kept in the database) goes
before them.

The photo fills the whole card on the shelf "What are you cooking today?", a round bowl in "Healthy Tokri", and the top of
the dish's window and recipe. Without a photo, or when it does not load, our own basket with the vegetables stands there
instead. So a dish may be added without a photo.

To add or replace one (a photo taken at home is always the best one):

1. Crop it to 4:3 and save it as WebP, `800x600`, with the id from `src/features/dishes/dishes.ts` as its name. Close,
   bright and warm works best. Keep the dish in the middle: the bowl shows a circle, and the card an upright cut.
2. Name who made it, the licence and the original in `src/features/dishes/dishPhotos.ts`. The app shows it at
   `/photo-credits`. Only free licences: CC0, CC BY, CC BY-SA, public domain or the
   Unsplash licence (free, also for a shop). On Unsplash read the title on the photo's own page before using it: the search
   also shows meat and fish. Never a photo marked Unsplash+.
3. Run `npm run images:small` for the phone-size copy.

Still without a photo (21), because no free one was found that surely shows this dish, and surely without meat or egg:
`bhogi`, `shepu`, `math`, `alu-bhaji`, `kairi-dal`, `tondli-bhat`, `gharge`, `chavli`, `harbhara-usal`, `ambadi`,
`takatla-palak`, `kandyachi-pat`, `mirchi-thecha`, `mula-koshimbir`, `shevga-soup`, `akkha-masoor`, `bharli-mirchi`,
`veg-pulao`, `veg-biryani`, `veg-sandwich`, `muthia`. A photo from our own kitchen is the best one for these.

---

## Photos on empty pages (`public/pages/<name>.webp`)

The empty cart and the customer's empty order list open with a photo, `720x450`. Name the photographer in `PAGE_PHOTOS` in
`src/features/legal/photoCredits.ts`.
