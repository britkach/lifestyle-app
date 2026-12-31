# Recipe photo provenance

Date: 2026-12-10

Own-post photos were tried first via the connected Facebook and Instagram accounts. The connectors did not expose usable post thumbnails: Facebook `saved list` items carry no image fields and `post read` returned only the reel path as `thumbnail_url`; Instagram `saved-posts` returned null `media_thumbnail_url`/`media_url` and `post` returned only the author profile picture. So every photo below is a matching food photo found with image-search, downloaded locally (not hotlinked), resized to max 800px wide, and saved as JPEG quality 82. Each was visually checked against the dish.

Storage: the GitHub push route for this app is UTF-8 text only, so binary JPGs cannot be pushed as files. The photos are therefore stored as base64 JPEG text in `data/recipe-photos.ts` (keyed by recipe id) and served by `app/api/recipe-photo/[id]/route.ts` at `/api/recipe-photo/<recipe-id>`. They were originally saved as `public/recipes/<recipe-id>.jpg` (the paths in the table below); each base64 entry was round-trip verified byte-identical (SHA-256) to its JPG before the JPG files were removed.

Result: 21 of 21 recipes got a photo (0 own-post, 21 image-search, 0 failures).

| Recipe | File | Source | Source page |
|---|---|---|---|
| Thanksgiving Golden Harvest Crunch Salad (`thanksgiving-harvest-salad`) | `public/recipes/thanksgiving-harvest-salad.jpg` (800x1200) | image-search: "roasted carrots Brussels sprouts salad goat cheese pecans" | https://www.foodbymaria.com/carrot-salad-2/ |
| Crispy Smashed Potatoes, Whipped Feta & Hot Honey (`crispy-smashed-potatoes-whipped-feta`) | `public/recipes/crispy-smashed-potatoes-whipped-feta.jpg` (800x1200) | image-search: "crispy smashed potatoes whipped feta hot honey" | https://recipesrealm.net/crispy-smashed-potatoes-with-whipped-feta/ |
| One-Pan Dumplings in Coconut Miso Sauce (`one-pan-dumplings`) | `public/recipes/one-pan-dumplings.jpg` (800x533) | image-search: "dumplings in coconut miso sauce bok choy" | https://www.artofit.org/image-gallery/388505905354460149/heerlijke-kruidige-nasi-met-gehakt-recept-van/ |
| Protein-Packed Gluten-Free Pizza Bites (`protein-pizza-bites`) | `public/recipes/protein-pizza-bites.jpg` (572x1024) | image-search: "pizza bites muffin tin pepperoni mozzarella" | https://spiceupbites.com/mini-cottage-cheese-pizza-bites/ |
| Bang Bang Chicken Skewers (`bang-bang-chicken-skewers`) | `public/recipes/bang-bang-chicken-skewers.jpg` (800x1200) | image-search: "bang bang chicken skewers" | https://www.cookedandloved.com/recipes/bang-bang-chicken-skewers/ |
| Chicken Pot Pie Soup (`chicken-pot-pie-soup`) | `public/recipes/chicken-pot-pie-soup.jpg` (800x1000) | image-search: "chicken pot pie soup bowl" | https://goldendailyrecipes.com/chicken-pot-pie-soup/ |
| Fall Tortellini Soup (`fall-tortellini-soup`) | `public/recipes/fall-tortellini-soup.jpg` (800x1200) | image-search: "Italian sausage tortellini soup spinach" | (no page URL returned; image URL: https://i.pinimg.com/originals/9e/e5/cb/9ee5cbf0320cdb323ad8bdbf44b8a84f.webp) |
| Birria Tacos (`birria-tacos`) | `public/recipes/birria-tacos.jpg` (380x380) | image-search: "birria tacos with consomme" | https://thelocalbarrel.com/caribbean-crab-cake-recipe/ |
| Soft Dinner Rolls (Sourdough Optional) (`dinner-rolls`) | `public/recipes/dinner-rolls.jpg` (800x1000) | image-search: "soft dinner rolls in baking pan" | https://lustsnap.com/look/mini-dinner-roll-recipe |
| Spiced Old Fashioned (`spiced-old-fashioned`) | `public/recipes/spiced-old-fashioned.jpg` (800x1202) | image-search: "spiced old fashioned cocktail orange peel star anise" | (no page URL returned; image URL: https://libationchronicles.com/wp-content/uploads/2025/11/Spiced-old-fashioned-cocktail-14.jpg) |
| Devil's Margarita (`devils-margarita`) | `public/recipes/devils-margarita.jpg` (800x800) | image-search: "devil's margarita cocktail red wine float" | https://momsdinner.net/devils-margarita/ |
| Slow-Cooked Barbacoa (`slow-cooked-barbacoa`) | `public/recipes/slow-cooked-barbacoa.jpg` (800x800) | image-search: "shredded beef barbacoa" | https://feedthepins.com/recipes/slow-cooker-beef-barbacoa |
| Oreo McFlurry Protein Ice Cream (Creami) (`oreo-mcflurry-creami`) | `public/recipes/oreo-mcflurry-creami.jpg` (700x492) | image-search: "oreo mcflurry ice cream" | https://magicpin.in/Bangalore/Orion-Avenue-Mall/Restaurant/Mcdonalds/store/93796/delivery |
| Overnight Protein Cookie Dough (`overnight-cookie-dough`) | `public/recipes/overnight-cookie-dough.jpg` (800x967) | image-search: "cookie dough bowl chocolate chips" | https://chefstrawberries.com/edible-chocolate-chip-cookie-dough-best-recipe/ |
| Spicy Lasagna Soup (`spicy-lasagna-soup`) | `public/recipes/spicy-lasagna-soup.jpg` (800x1192) | image-search: "lasagna soup bowl ricotta" | https://momsbestrecipes.com/cheesy-hearty-lasagna-soup/ |
| Air Fryer Steak Bites (`air-fryer-steak-bites`) | `public/recipes/air-fryer-steak-bites.jpg` (770x770) | image-search: "garlic butter steak bites" | https://emmaarecipes.com/garlic-butter-steak-bites/ |
| Sea Salt & Honey Protein Ice Cream (Creami) (`sea-salt-honey-ice-cream`) | `public/recipes/sea-salt-honey-ice-cream.jpg` (768x768) | image-search: "honey ice cream flaky sea salt" | https://www.bakoglass.se/recept/ramsorbet |
| Double Oreo Protein Ice Cream (Creami) (`double-oreo-protein-ice-cream`) | `public/recipes/double-oreo-protein-ice-cream.jpg` (736x1104) | image-search: "chocolate oreo ice cream" | https://www.pinterest.co.uk/pin/homemade-oreo-ice-cream--824299538069088873/ |
| Cosmic Brownie Protein Ice Cream (Creami) (`cosmic-brownie-protein-ice-cream`) | `public/recipes/cosmic-brownie-protein-ice-cream.jpg` (610x763) | image-search: "cosmic brownie ice cream" | https://lmld.org/web-stories/cosmic-brownie-ice-cream/ |
| Honey Mustard Pretzel Chicken Tenders (`honey-mustard-pretzel-tenders`) | `public/recipes/honey-mustard-pretzel-tenders.jpg` (720x991) | image-search: "pretzel crusted chicken tenders honey mustard" | https://caitsplate.com/category/meal/page/4/ |
| Nashville Hot Honey Chicken Tenders (`nashville-hot-honey-tenders`) | `public/recipes/nashville-hot-honey-tenders.jpg` (800x800) | image-search: "nashville hot chicken tenders pickles" | https://www.bestchickenrecipes.net/nashville-hot-chicken-tenders/ |

Notes:
- `birria-tacos.jpg` is 380x380, the largest download-safe candidate that passed preflight; all others are 572-800px wide.
- A few source-page URLs returned by image-search do not match the image subject (e.g. birria tacos, one-pan dumplings); they are recorded as returned. The downloaded images themselves were visually verified to show the dish.
- These are third-party food photos used as local placeholders/illustrations for a personal app; check rights before any public/commercial use.

## Auto-update additions — 2026-12-18

Four recipes saved on Facebook Dec 17–18, 2026, added by the recipe auto-update job. Same method as above: image-search photo of the dish (not the creator's photo), downloaded, resized to max 800px wide, JPEG quality 82, visually checked, stored as base64 in `data/recipe-photos.ts`.

| Recipe | File | Source | Source page |
|---|---|---|---|
| Blueberry Baked Oats (`blueberry-baked-oats`) | (800x1066) | image-search: "blueberry baked oats casserole blueberry topping" | https://www.leyarecipes.com/blueberry-baked-oatmeal/ |
| Roasted Garlic Parmesan Chicken & Rice Bake (`roasted-garlic-parmesan-chicken-rice-bake`) | (800x893) | image-search: "creamy chicken and rice casserole baking dish" | https://vliet.me/creamy-chicken-rice-casserole/ |
| Sweet Potato Egg Bake (`sweet-potato-egg-bake`) | (800x1000) | image-search: "sweet potato egg bake breakfast casserole sausage" | https://www.emiliorecipes.com/sweet-potato-egg-casserole/ |
| Red Wine Braised Beef Pie (`red-wine-braised-beef-pie`) | (800x1215) | image-search: "red wine braised beef cottage pie mashed potatoes" | https://lecoupdegrace.ca/en/recipe/red-wine-braised-beef-shepherds-pie/ |

## Auto-update additions — 2026-12-22

Three recipes saved on Instagram, added by the recipe auto-update job. Same method as above: image-search photo of the dish (not the creator's photo), downloaded, resized to max 800px wide, JPEG quality 82, visually checked, stored as base64 in `data/recipe-photos.ts`. The sweet potato skewers photo had a caption strip along the bottom, cropped off before storing.

| Recipe | File | Source | Source page |
|---|---|---|---|
| Honey-Glazed Carrots with Miso Hummus (`honey-glazed-carrots-miso-hummus`) | (800x533) | image-search: "honey glazed roasted carrots white bean hummus platter" | https://www.lakewinds.coop/recipe-collection/feast-favorites/ |
| Golden Sweet Potato Skewers with Feta, Walnuts & Cranberry Maple (`golden-sweet-potato-skewers`) | (512x588) | image-search: "sweet potato skewers feta walnuts cranberry glaze" | (no page URL returned; image URL: https://i.pinimg.com/originals/35/32/2e/35322e3950f4672f65789d07de169e63.jpg) |
| Roasted Shredded Brussels Sprouts with Parmesan and Lemon (`roasted-shredded-brussels-sprouts`) | (800x1200) | image-search: "roasted shredded brussels sprouts parmesan lemon" | https://wendypolisi.com/crispy-roasted-shaved-brussels-sprouts/ |

## Auto-update additions — 2026-12-27

One recipe saved on Facebook, added by the recipe auto-update job. Same method as above: image-search photo of the dish (not the creator's photo), downloaded, resized to max 800px wide, JPEG quality 82, visually checked, stored as base64 in `data/recipe-photos-2.ts`.

| Recipe | File | Source | Source page |
|---|---|---|---|
| Tuscan Beef & Gnocchi (`tuscan-beef-gnocchi`) | (800x1199) | image-search: "Tuscan ground beef gnocchi creamy spinach parmesan skillet" | (no page URL returned; image URL: https://i.pinimg.com/originals/b0/64/00/b06400600415ad9a727a418ab08b97cc.jpg) |

## Skipped-recipe extraction additions — 2026-12-29

26 recipes extracted from the 41 skipped candidates of the 2026-12-10 scan (Brian approved 2026-12-29; staged locally awaiting push approval, not live). Same photo method as above: image-search photo of the dish/drink (not the creator's photo), downloaded, resized to max 800px wide, JPEG quality 82, visually checked on a contact sheet, stored as base64 in `data/recipe-photos-3.ts` (first 13) and `data/recipe-photos-4.ts` (last 13) to keep push size manageable; `app/api/recipe-photo/[id]/route.ts` merges all four photo files.

| Recipe | File | Source | Source page |
|---|---|---|---|
| Mezcal & Aperol Cocktail (`mezcal-and-aperol-cocktail`) | (720x1080) | image-search: "mezcal aperol grapefruit cocktail tajin rim" | (no page URL returned; image URL: https://itp.mediavine.com/video-poster/720x1280/https://thumbnails.scriptwrapper.com/9480/IJNszUWZom6Mea4Cyhk3) |
| Smoked Cinnamon Old-Fashioned (`smoked-cinnamon-old-fashioned`) | (683x1024) | image-search: "smoked cinnamon old fashioned cocktail" | https://kitchensubstitute.com/old-fashioned-cocktails/ |
| Orange Sauce, San Jose Style (`orange-sauce-san-jose-style`) | (800x800) | image-search: "orange sauce bowl vietnamese dipping sauce" | https://www.savorysweetspoon.com/nuoc-cham/ |
| Frozen Tropical Margarita (`frozen-tropical-margarita`) | (800x800) | image-search: "frozen margarita tropical cocktail" | https://teresasrecipes.com/recipe/frozen-mango-margarita |
| Tequila Old Fashioned (`tequila-old-fashioned`) | (800x1200) | image-search: "tequila old fashioned cocktail orange peel" | https://fruitonix.com/8-tequila-cocktails-worth-trying-this-weekend/ |
| Mezcal Smash (`mezcal-smash`) | (800x524) | image-search: "mezcal smash cocktail basil" | https://clubambiance.eu/en/ingredients/L/lemon-juice-m381 |
| Zapatero (Mezcal Bourbon Old Fashioned) (`zapatero-mezcal-bourbon-old-fashioned`) | (800x450) | image-search: "mezcal old fashioned cocktail cinnamon" | https://adidas-sport-shorts.blogspot.com/2018/12/mezcal-old-fashioned.html |
| Sleeping Lotus (`sleeping-lotus`) | (340x270) | image-search: "tiki cocktail coupe lime" | https://www.etsy.com/listing/1585470963/trader-vics-famous-bar-quote-wooden-sign |
| Water Lily (`water-lily`) | (800x1000) | image-search: "water lily cocktail coupe lemon twist" | https://its-a-drink.de/water-lily-cocktail-gin-and-violet-liqueur/ |
| Oreo McFlurry Creami (`oreo-mcflurry-creami-minnyhustlers`) | (800x600) | image-search: "oreo mcflurry ice cream cup" | https://www.mcdonalds.com.pe/restaurantes/lima/benavides-aurora-bau/pedidos/pide-y-retira/postres |
| Clover Club (`clover-club`) | (640x800) | image-search: "clover club cocktail raspberry coupe" | https://cocktailkompasset.dk/ingredienser/lemon |
| Champs Élysées (`champs-elysees`) | (800x600) | image-search: "champs elysees cognac cocktail coupe" | https://thedailybourbon.com/how-to-make-a-champs-elysees/ |
| Nor'Easter Highball (`noreaster-highball`) | (800x1199) | image-search: "whiskey ginger highball cocktail lime" | https://www.garnishwithlemon.com/ginger-whiskey-cocktail/ |
| Cinnamon Maple Whiskey Sour (`cinnamon-maple-whiskey-sour`) | (800x1000) | image-search: "cinnamon maple whiskey sour cocktail" | https://angelinarecipes.com/vanilla-cinnamon-maple-whiskey-sour/ |
| Thanksgiving Pickle Dip (`thanksgiving-pickle-dip`) | (800x661) | image-search: "dill pickle dip bowl crackers" | https://flavorswelove.com/22-game-day-dip-recipes-that-steal-the-show/ |
| Gin Basil Smash (`gin-basil-smash`) | (800x533) | image-search: "gin basil smash cocktail" | https://pourmoreinto.life/sv/drinkar/gin-basil-smash/ |
| Best Pizza Dough (`best-pizza-dough`) | (800x600) | image-search: "pizza dough balls proofing tray" | https://www.outdoorchef.com/magazin/fragen-tipps/neapolitanischer-pizzateig/ |
| Whiskey Peach Smash (`whiskey-peach-smash`) | (800x1000) | image-search: "whiskey peach smash cocktail mint" | https://expertcocktails.com/recipes |
| El Diablo (`el-diablo`) | (800x600) | image-search: "el diablo cocktail tequila cassis ginger beer" | https://whatcanipour.com/recipes/el-diablo |
| Frenchie (`frenchie`) | (800x800) | image-search: "frenchie cocktail gin grapefruit coupe" | https://www.drinksimplicity.com/gin-no-3-recipes/2026/5/26/the-frenchie |
| Oaxacanite (`oaxacanite`) | (800x533) | image-search: "mezcal cocktail coupe lime" | https://www.cocktail-me.fr/mezcal-margarita.html |
| Ninja Creami Mango Sorbet (`ninja-creami-mango-sorbet`) | (800x1200) | image-search: "mango sorbet scoop bowl" | https://www.connoisseurusveg.com/creamy-mango-sorbet/ |
| Air Fried Garlic Parmesan Chicken Skewers (`air-fried-garlic-parmesan-chicken-skewers`) | (800x800) | image-search: "garlic parmesan chicken skewers air fryer" | https://recipemaestro.com/air-fryer-garlic-parmesan-chicken-skewers/print/10228/ |
| Roasted Feta Tomato Soup (`roasted-feta-tomato-soup`) | (800x602) | image-search: "roasted feta tomato soup bowl" | https://theplantbasedschool.com/roasted-tomato-soup/ |
| Crispy Potato Stacks with Garlic Herb Butter (`crispy-potato-stacks-garlic-herb-butter`) | (800x1000) | image-search: "crispy potato stacks muffin tin garlic butter" | https://dishicious.com/potato-stacks-garlic-herb-butter/ |
| Cranberry Gold Rush (`cranberry-gold-rush`) | (650x975) | image-search: "cranberry bourbon gold rush cocktail" | https://dreeborba.blogspot.com/2021/05/christmas-bourbon-drinks-bourbon.html |

## Auto-update additions — 2026-12-31

2 recipes saved on Facebook, added by a manual recipe update run (same rules as the Sunday auto-update). Same photo method as above: image-search photo of the dish (not the creator's photo), downloaded, resized to max 800px wide, JPEG quality 82, visually checked, stored as base64 in `data/recipe-photos-5.ts`; `app/api/recipe-photo/[id]/route.ts` now merges all five photo files.

| Recipe | File | Source | Source page |
|---|---|---|---|
| Creamy Curry Lentil Soup (`creamy-curry-lentil-soup`) | (800x1067) | image-search: "creamy curry lentil soup bowl" | https://www.recipesbykatie.com/curry-lentil-soup/ |
| Roasted Garlic Red Pepper Soup (`roasted-garlic-red-pepper-soup`) | (800x1200) | image-search: "roasted red pepper tomato soup bowl" | https://suebeehomemaker.com/creamy-roasted-red-pepper-tomato-soup/ |
