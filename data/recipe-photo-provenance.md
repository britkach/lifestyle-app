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
