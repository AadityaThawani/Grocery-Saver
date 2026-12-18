export type GroceryCategory =
  | "Bakery & Bread"
  | "Dairy & Eggs"
  | "Fruit & Veg"
  | "Meat & Fish"
  | "Pantry & Pasta"
  | "Drinks"
  | "Frozen"
  | "Snacks"
  | "Household";

export interface UkCatalogItem {
  id: string;
  name: string;
  category: GroceryCategory;
  typicalSize?: string;
  synonyms?: string[];
}

type RawCatalogEntry = [name: string, typicalSize?: string, synonyms?: string[]];

function buildCategory(
  category: GroceryCategory,
  prefix: string,
  entries: RawCatalogEntry[]
): UkCatalogItem[] {
  return entries.map(([name, typicalSize, synonyms], idx) => ({
    id: `${prefix}-${idx + 1}`,
    name,
    category,
    typicalSize,
    synonyms,
  }));
}

const BAKERY_ITEMS = buildCategory("Bakery & Bread", "bakery", [
  ["White Sliced Bread", "800g", ["white loaf", "toastie bread", "bread"]],
  ["Wholemeal Sliced Bread", "800g", ["brown bread", "wholegrain loaf", "bread"]],
  ["Seeded Bread", "800g", ["multiseed loaf", "granary bread"]],
  ["Hovis Soft White Bread", "800g", ["hovis white", "bread"]],
  ["Hovis Wholemeal Bread", "800g", ["hovis brown", "bread"]],
  ["Hovis Best of Both Bread", "750g", ["hovis 50/50", "bread"]],
  ["Hovis Seed Sensations Bread", "800g", ["hovis seeded"]],
  ["Warburtons Toastie White Bread", "800g", ["warburtons white", "thick white bread"]],
  ["Warburtons Medium White Bread", "800g", ["warburtons bread"]],
  ["Warburtons Wholemeal Bread", "800g", ["warburtons brown"]],
  ["Warburtons Danish White Bread", "400g", ["small loaf"]],
  ["Warburtons Seeded Batch Bread", "800g", ["warburtons seeded"]],
  ["Kingsmill Soft White Bread", "800g", ["kingsmill white"]],
  ["Kingsmill 50/50 Bread", "800g", ["kingsmill fifty fifty"]],
  ["Kingsmill Tasty Wholemeal Bread", "800g", ["kingsmill brown"]],
  ["Sourdough Loaf", "400g", ["artisan bread", "crusty bread"]],
  ["Tiger Bread Loaf", "400g", ["giraffe bread"]],
  ["French Baguette", "250g", ["french stick", "baguette"]],
  ["Part Baked Baguettes", "2 pack", ["bake at home baguettes"]],
  ["Ciabatta Loaf", "270g", ["italian bread"]],
  ["Brioche Burger Buns", "4 pack", ["burger buns", "brioche rolls"]],
  ["White Bread Rolls", "6 pack", ["baps", "cobs", "barm cakes"]],
  ["Wholemeal Bread Rolls", "6 pack", ["brown rolls"]],
  ["Hot Dog Rolls", "6 pack", ["finger rolls"]],
  ["Plain Bagels", "5 pack", ["new york bakery bagels"]],
  ["Sesame Bagels", "5 pack", ["bagels"]],
  ["Cinnamon & Raisin Bagels", "5 pack", ["sweet bagels"]],
  ["Crumpets", "6 pack", ["warburtons crumpets", "pikelets"]],
  ["English Muffins", "4 pack", ["breakfast muffins"]],
  ["Plain Tortilla Wraps", "8 pack", ["wraps", "flour tortillas"]],
  ["Wholemeal Tortilla Wraps", "8 pack", ["brown wraps"]],
  ["White Pitta Bread", "6 pack", ["pita bread"]],
  ["Wholemeal Pitta Bread", "6 pack", ["brown pitta"]],
  ["Garlic & Coriander Naan Bread", "2 pack", ["naan", "indian bread"]],
  ["Plain Naan Bread", "2 pack", ["naan"]],
  ["All Butter Croissants", "4 pack", ["croissants", "pastries"]],
  ["Pain au Chocolat", "4 pack", ["chocolate croissants"]],
  ["Hot Cross Buns", "4 pack", ["spiced buns"]],
  ["Sultana Scones", "4 pack", ["fruit scones"]],
  ["Potato Waffles", "10 pack", ["breakfast waffles"]],
  ["Scotch Pancakes", "6 pack", ["pancakes"]],
  ["Malt Loaf", "260g", ["soreen malt loaf"]],
  ["Garlic Bread Baguette", "170g", ["garlic bread"]],
  ["Puff Pastry Sheet", "320g", ["jus rol puff pastry"]],
  ["Shortcrust Pastry Sheet", "320g", ["jus rol shortcrust"]],
  ["Gluten Free White Bread", "400g", ["gf bread", "genius bread"]],
]);

const DAIRY_ITEMS = buildCategory("Dairy & Eggs", "dairy", [
  ["Semi Skimmed Milk", "2 pints", ["milk", "green top milk", "1.136l"]],
  ["Semi Skimmed Milk", "4 pints", ["milk", "2.272l", "large milk"]],
  ["Semi Skimmed Milk", "6 pints", ["milk", "3.4l"]],
  ["Whole Milk", "2 pints", ["full fat milk", "blue top milk"]],
  ["Whole Milk", "4 pints", ["full fat milk", "blue milk"]],
  ["Skimmed Milk", "2 pints", ["red top milk"]],
  ["Organic Semi Skimmed Milk", "2 pints", ["organic milk", "yeo valley milk"]],
  ["Cravendale Semi Skimmed Milk", "2L", ["filtered milk", "arla cravendale"]],
  ["Oatly Oat Drink Barista", "1L", ["oat milk", "oatly"]],
  ["Alpro Oat Milk Unsweetened", "1L", ["alpro oat", "plant milk"]],
  ["Alpro Soya Milk Unsweetened", "1L", ["soy milk", "alpro soya"]],
  ["Alpro Almond Milk Unsweetened", "1L", ["almond milk"]],
  ["Free Range Medium Eggs", "6 pack", ["eggs", "6 eggs"]],
  ["Free Range Large Eggs", "6 pack", ["eggs", "large eggs"]],
  ["Free Range Medium Eggs", "12 pack", ["dozen eggs", "12 eggs"]],
  ["Free Range Large Eggs", "12 pack", ["12 large eggs"]],
  ["Clarence Court Burford Brown Eggs", "6 pack", ["burford brown"]],
  ["Salted Block Butter", "250g", ["butter", "british butter"]],
  ["Unsalted Block Butter", "250g", ["baking butter"]],
  ["Lurpak Slightly Salted Spreadable", "400g", ["lurpak", "butter"]],
  ["Lurpak Slightly Salted Block", "250g", ["lurpak butter"]],
  ["Kerrygold Pure Irish Butter", "250g", ["kerrygold"]],
  ["Anchor Spreadable Butter", "400g", ["anchor butter"]],
  ["Flora Buttery Spread", "450g", ["flora", "margarine"]],
  ["Clover Original Spread", "500g", ["clover"]],
  ["Mature Cheddar Cheese", "350g", ["cheddar", "cheese"]],
  ["Extra Mature Cheddar Cheese", "350g", ["strong cheddar"]],
  ["Mild Cheddar Cheese", "350g", ["mild cheese"]],
  ["Cathedral City Mature Cheddar", "350g", ["cathedral city", "cheddar"]],
  ["Pilgrims Choice Mature Cheddar", "350g", ["pilgrims choice"]],
  ["Grated Mature Cheddar", "250g", ["shredded cheese", "grated cheese"]],
  ["Red Leicester Cheese", "350g", ["red leicester"]],
  ["Mozzarella Ball", "125g", ["fresh mozzarella"]],
  ["Grated Mozzarella", "250g", ["pizza cheese"]],
  ["Halloumi Cheese", "225g", ["cypriot halloumi"]],
  ["Feta Cheese", "200g", ["greek feta"]],
  ["Parmesan Cheese", "150g", ["parmigiano reggiano"]],
  ["Brie Cheese", "160g", ["french brie"]],
  ["Philadelphia Original Soft Cheese", "165g", ["cream cheese", "philly"]],
  ["Cottage Cheese Natural", "300g", ["cottage cheese"]],
  ["Babybel Original", "6 pack", ["mini babybel"]],
  ["Dairylea Triangles", "8 pack", ["cheese triangles"]],
  ["Greek Style Natural Yogurt", "500g", ["greek yoghurt", "yogurt"]],
  ["Fage Total 0% Greek Yogurt", "450g", ["fage yogurt"]],
  ["Yeo Valley Natural Yogurt", "450g", ["yeo valley yoghurt"]],
  ["Muller Corner Yogurts", "6 pack", ["muller corner"]],
  ["Activia Strawberry Yogurt", "4 pack", ["activia"]],
  ["Double Cream", "300ml", ["heavy cream"]],
  ["Single Cream", "300ml", ["pouring cream"]],
  ["Creme Fraiche", "300ml", ["creme fraiche"]],
  ["Soured Cream", "300ml", ["sour cream"]],
  ["Custard Carton", "500g", ["ambrosia custard"]],
]);

const FRUIT_VEG_ITEMS = buildCategory("Fruit & Veg", "produce", [
  ["Bananas", "5 pack", ["loose bananas", "fairtrade bananas"]],
  ["Gala Apples", "6 pack", ["apples", "red apples"]],
  ["Pink Lady Apples", "4 pack", ["apples"]],
  ["Granny Smith Apples", "6 pack", ["green apples"]],
  ["Conference Pears", "4 pack", ["pears"]],
  ["Easy Peelers", "600g", ["satsumas", "clementines", "tangerines"]],
  ["Oranges", "4 pack", ["navel oranges"]],
  ["Lemons", "4 pack", ["unwaxed lemons"]],
  ["Limes", "4 pack", ["fresh limes"]],
  ["Seedless Green Grapes", "500g", ["grapes"]],
  ["Seedless Red Grapes", "500g", ["red grapes"]],
  ["Strawberries", "400g", ["british strawberries"]],
  ["Blueberries", "150g", ["fresh blueberries"]],
  ["Raspberries", "150g", ["fresh raspberries"]],
  ["Blackberries", "150g", ["fresh blackberries"]],
  ["Ripe Avocados", "2 pack", ["avocado"]],
  ["Mango", "each", ["ripe mango"]],
  ["Pineapple", "each", ["fresh pineapple"]],
  ["Kiwi Fruit", "4 pack", ["kiwis"]],
  ["White Potatoes", "2.5kg", ["potatoes", "spuds"]],
  ["Maris Piper Potatoes", "2kg", ["roasting potatoes", "chipping potatoes"]],
  ["Baby New Potatoes", "750g", ["salad potatoes", "jersey royals"]],
  ["Baking Potatoes", "4 pack", ["jacket potatoes"]],
  ["Sweet Potatoes", "1kg", ["sweet potato"]],
  ["Carrots", "1kg", ["british carrots"]],
  ["Brown Onions", "1kg", ["onions", "yellow onions"]],
  ["Red Onions", "3 pack", ["red onion"]],
  ["Spring Onions", "100g", ["scallions", "salad onions"]],
  ["Garlic Bulb", "each", ["fresh garlic"]],
  ["Broccoli", "350g", ["fresh broccoli"]],
  ["Tenderstem Broccoli", "200g", ["long stem broccoli"]],
  ["Cauliflower", "each", ["fresh cauliflower"]],
  ["Closed Cup Mushrooms", "300g", ["white mushrooms"]],
  ["Chestnut Mushrooms", "250g", ["brown mushrooms"]],
  ["Salad Tomatoes", "6 pack", ["tomatoes"]],
  ["Cherry Tomatoes", "250g", ["baby plum tomatoes", "vine tomatoes"]],
  ["Cucumber", "each", ["whole cucumber"]],
  ["Iceberg Lettuce", "each", ["lettuce"]],
  ["Little Gem Lettuce", "2 pack", ["gem lettuce"]],
  ["Baby Spinach", "200g", ["spinach leaves"]],
  ["Wild Rocket", "60g", ["rocket salad"]],
  ["Mixed Salad Leaves", "120g", ["bistro salad"]],
  ["Mixed Peppers", "3 pack", ["bell peppers", "red pepper"]],
  ["Courgettes", "3 pack", ["zucchini"]],
  ["Aubergine", "each", ["eggplant"]],
  ["Green Beans", "220g", ["fine beans"]],
  ["Sweetcorn Cobettes", "4 pack", ["corn on the cob"]],
  ["Celery", "each", ["fresh celery"]],
  ["Leeks", "500g", ["british leeks"]],
  ["Parsnips", "500g", ["fresh parsnips"]],
  ["Butternut Squash", "each", ["squash"]],
  ["Fresh Ginger", "125g", ["root ginger"]],
  ["Fresh Coriander", "30g", ["cilantro"]],
  ["Fresh Basil", "30g", ["basil leaves"]],
  ["Red Chillies", "60g", ["chilli peppers"]],
]);

const MEAT_FISH_ITEMS = buildCategory("Meat & Fish", "meat", [
  ["Chicken Breast Fillets", "650g", ["chicken breast", "chicken"]],
  ["Chicken Thigh Fillets", "500g", ["chicken thighs"]],
  ["Whole Medium Chicken", "1.6kg", ["roast chicken"]],
  ["Chicken Drumsticks", "1kg", ["chicken legs"]],
  ["Diced Chicken Breast", "400g", ["cubed chicken"]],
  ["Lean Beef Mince 5% Fat", "500g", ["beef mince", "minced beef", "5% mince"]],
  ["Beef Mince 12% Fat", "500g", ["mince beef"]],
  ["Beef Sirloin Steak", "225g", ["sirloin steak", "steak"]],
  ["Beef Ribeye Steak", "225g", ["ribeye steak"]],
  ["Beef Rump Steak", "225g", ["rump steak"]],
  ["Diced Beef Steak", "400g", ["stewing beef"]],
  ["Pork Sausages", "8 pack", ["cumberland sausages", "lincolnshire sausages"]],
  ["Richmond Thick Pork Sausages", "8 pack", ["richmond sausages"]],
  ["Smoked Back Bacon", "300g", ["bacon", "smoked bacon"]],
  ["Unsmoked Back Bacon", "300g", ["unsmoked bacon"]],
  ["Smoked Streaky Bacon", "240g", ["streaky bacon"]],
  ["Pork Loin Chops", "500g", ["pork chops"]],
  ["Pork Mince 5% Fat", "500g", ["minced pork"]],
  ["Lamb Mince", "500g", ["minced lamb"]],
  ["Lamb Chops", "350g", ["lamb cutlets"]],
  ["Turkey Breast Mince", "500g", ["turkey mince"]],
  ["Cooked Sliced Ham", "120g", ["wafer thin ham", "honey roast ham"]],
  ["Cooked Chicken Slices", "150g", ["roast chicken slices"]],
  ["Chorizo Ring", "225g", ["spanish chorizo"]],
  ["Pepperoni Slices", "70g", ["sliced pepperoni"]],
  ["Salmon Fillets", "240g", ["atlantic salmon", "2 salmon fillets"]],
  ["Smoked Salmon", "100g", ["scottish smoked salmon"]],
  ["Cod Fillets", "250g", ["fresh cod"]],
  ["Haddock Fillets", "250g", ["smoked haddock"]],
  ["Sea Bass Fillets", "180g", ["seabass"]],
  ["King Prawns Cooked", "150g", ["prawns", "raw king prawns"]],
  ["Smoked Mackerel Fillets", "200g", ["mackerel"]],
  ["Quorn Mince", "300g", ["vegetarian mince"]],
  ["Quorn Pieces", "300g", ["vegetarian chicken"]],
  ["Firm Tofu", "280g", ["cauldron tofu", "tofu"]],
]);

const PANTRY_ITEMS = buildCategory("Pantry & Pasta", "pantry", [
  ["Penne Pasta", "500g", ["pasta", "dried pasta"]],
  ["Spaghetti", "500g", ["pasta", "napolina spaghetti"]],
  ["Fusilli Pasta", "500g", ["pasta twists", "spirals"]],
  ["Tagliatelle", "500g", ["pasta nests"]],
  ["Lasagne Sheets", "500g", ["lasagna"]],
  ["Basmati Rice", "1kg", ["tilda basmati rice", "white rice"]],
  ["Long Grain White Rice", "1kg", ["rice"]],
  ["Microwave Basmati Rice", "250g", ["uncle bens rice", "bens original"]],
  ["Egg Noodles", "250g", ["medium egg noodles"]],
  ["Couscous", "500g", ["plain couscous"]],
  ["Red Split Lentils", "500g", ["lentils"]],
  ["Baked Beans in Tomato Sauce", "415g", ["beans", "tinned beans"]],
  ["Heinz Baked Beans", "415g", ["heinz beans"]],
  ["Heinz Baked Beans 4 Pack", "4x415g", ["heinz beans multipack"]],
  ["Chopped Tomatoes", "400g", ["tinned tomatoes", "napolina tomatoes"]],
  ["Plum Peeled Tomatoes", "400g", ["tinned plum tomatoes"]],
  ["Tomato Passata", "500g", ["passata"]],
  ["Tomato Puree", "200g", ["tomato paste"]],
  ["Tinned Sweetcorn", "325g", ["green giant sweetcorn"]],
  ["Tinned Chickpeas", "400g", ["chickpeas"]],
  ["Tinned Kidney Beans", "400g", ["red kidney beans"]],
  ["Tinned Black Beans", "400g", ["black beans"]],
  ["Coconut Milk", "400ml", ["tinned coconut milk"]],
  ["Tinned Tuna Chunks in Spring Water", "4x145g", ["john west tuna", "tuna"]],
  ["Tinned Tuna in Sunflower Oil", "4x145g", ["tuna"]],
  ["Heinz Cream of Tomato Soup", "400g", ["tomato soup", "heinz soup"]],
  ["Dolmio Bolognese Sauce", "500g", ["pasta sauce", "bolognese"]],
  ["Green Pesto", "190g", ["basil pesto", "sacla pesto"]],
  ["Tikka Masala Curry Sauce", "500g", ["pataks curry sauce", "curry jar"]],
  ["Korma Curry Sauce", "500g", ["korma sauce"]],
  ["Extra Virgin Olive Oil", "500ml", ["olive oil", "filippo berio"]],
  ["Olive Oil", "1L", ["cooking oil"]],
  ["Sunflower Oil", "1L", ["vegetable oil"]],
  ["Rapeseed Oil", "1L", ["cooking oil"]],
  ["Plain Flour", "1.5kg", ["all purpose flour", "mcdougalls"]],
  ["Self Raising Flour", "1.5kg", ["baking flour"]],
  ["Strong White Bread Flour", "1.5kg", ["bread flour"]],
  ["Granulated White Sugar", "1kg", ["silver spoon sugar", "tate and lyle"]],
  ["Caster Sugar", "1kg", ["baking sugar"]],
  ["Soft Brown Sugar", "500g", ["light brown sugar"]],
  ["Porridge Oats", "1kg", ["rolled oats", "quaker oats"]],
  ["Weetabix", "24 pack", ["wheat biscuits", "cereal"]],
  ["Kelloggs Corn Flakes", "500g", ["cornflakes", "cereal"]],
  ["Kelloggs Coco Pops", "480g", ["coco pops"]],
  ["Kelloggs Crunchy Nut", "500g", ["crunchy nut cornflakes"]],
  ["Shreddies Original", "460g", ["nestle shreddies"]],
  ["Granola Honey & Oat", "500g", ["granola", "jordans granola"]],
  ["Heinz Tomato Ketchup", "460g", ["ketchup", "tomato sauce"]],
  ["Hellmanns Real Mayonnaise", "400g", ["mayonnaise", "mayo"]],
  ["HP Brown Sauce", "450g", ["brown sauce"]],
  ["Colmans English Mustard", "170g", ["mustard"]],
  ["Soy Sauce Light", "150ml", ["kikkoman soy sauce"]],
  ["Worcestershire Sauce", "150ml", ["lea and perrins"]],
  ["Balsamic Vinegar", "250ml", ["vinegar"]],
  ["Malt Vinegar", "568ml", ["sarsons vinegar"]],
  ["Smooth Peanut Butter", "340g", ["sun pat", "meridian peanut butter"]],
  ["Crunchy Peanut Butter", "340g", ["peanut butter"]],
  ["Nutella Hazelnut Spread", "400g", ["nutella", "chocolate spread"]],
  ["Strawberry Jam", "340g", ["hartleys jam", "bonne maman"]],
  ["Marmalade", "454g", ["robertsons marmalade"]],
  ["Clear Honey", "340g", ["rowses honey", "squeezy honey"]],
  ["Marmite Yeast Extract", "250g", ["marmite"]],
  ["Bisto Gravy Granules", "190g", ["gravy"]],
  ["Oxo Beef Stock Cubes", "12 pack", ["stock cubes"]],
  ["Knorr Chicken Stock Pots", "4 pack", ["chicken stock"]],
  ["Table Salt", "750g", ["saxa salt", "sea salt"]],
  ["Black Peppercorns", "100g", ["black pepper"]],
  ["Smoked Paprika", "45g", ["schwartz paprika"]],
  ["Ground Cumin", "40g", ["cumin"]],
  ["Garam Masala", "40g", ["curry spice"]],
  ["Mixed Dried Herbs", "18g", ["italian herbs"]],
]);

const DRINKS_ITEMS = buildCategory("Drinks", "drinks", [
  ["Yorkshire Tea Bags", "80 pack", ["tea bags", "yorkshire tea"]],
  ["PG Tips Tea Bags", "80 pack", ["pg tips", "tea"]],
  ["Tetley Tea Bags", "80 pack", ["tetley tea"]],
  ["Twinings Earl Grey Tea", "50 pack", ["earl grey"]],
  ["Nescafe Gold Blend Instant Coffee", "200g", ["instant coffee", "nescafe"]],
  ["Nescafe Original Instant Coffee", "200g", ["coffee"]],
  ["Kenco Smooth Instant Coffee", "200g", ["kenco coffee"]],
  ["Lavazza Qualita Rossa Ground Coffee", "250g", ["ground coffee", "lavazza"]],
  ["Taylor of Harrogate Ground Coffee", "227g", ["taylors coffee"]],
  ["Hot Chocolate Powder", "400g", ["cadbury hot chocolate"]],
  ["Pure Orange Juice Smooth", "1L", ["tropicana orange juice", "orange juice"]],
  ["Pure Apple Juice", "1L", ["apple juice"]],
  ["Innocent Smoothie", "750ml", ["smoothie"]],
  ["Robinsons Orange Squash", "1L", ["orange squash", "diluting juice"]],
  ["Robinsons Summer Fruits Squash", "1L", ["squash"]],
  ["Ribena Blackcurrant Squash", "850ml", ["ribena"]],
  ["Coca Cola Original", "1.75L", ["coke", "coca-cola"]],
  ["Coca Cola Zero Sugar", "8x330ml", ["coke zero"]],
  ["Diet Coke", "8x330ml", ["diet cola"]],
  ["Pepsi Max", "8x330ml", ["pepsi"]],
  ["Irn Bru", "2L", ["irn-bru"]],
  ["Fanta Orange", "2L", ["fanta"]],
  ["Sprite Lemon Lime", "2L", ["sprite"]],
  ["Schweppes Indian Tonic Water", "1L", ["tonic water"]],
  ["Fever Tree Indian Tonic Water", "4x200ml", ["fever-tree"]],
  ["Still Mineral Water", "6x1.5L", ["buxton water", "evian", "bottled water"]],
  ["Sparkling Mineral Water", "6x1.5L", ["sparkling water", "san pellegrino"]],
  ["Lucozade Energy Orange", "900ml", ["lucozade"]],
  ["Red Bull Energy Drink", "4x250ml", ["red bull"]],
]);

const FROZEN_ITEMS = buildCategory("Frozen", "frozen", [
  ["Frozen Garden Peas", "900g", ["birds eye peas", "peas"]],
  ["Frozen Petits Pois", "700g", ["baby peas"]],
  ["Frozen Sweetcorn", "900g", ["sweetcorn"]],
  ["Frozen Mixed Vegetables", "900g", ["mixed veg"]],
  ["Frozen Broccoli Florets", "900g", ["frozen broccoli"]],
  ["Frozen Spinach", "750g", ["spinach"]],
  ["Frozen Mixed Berries", "500g", ["smoothie berries"]],
  ["McCain Oven Chips", "900g", ["oven chips", "chips"]],
  ["McCain Home Chips Straight Cut", "1kg", ["frozen chips"]],
  ["French Fries Frozen", "900g", ["skinny fries"]],
  ["Hash Browns Frozen", "700g", ["hash browns"]],
  ["Birds Eye Fish Fingers", "10 pack", ["cod fish fingers", "fish fingers"]],
  ["Breaded Cod Fillets Frozen", "4 pack", ["frozen fish"]],
  ["Frozen Chicken Nuggets", "400g", ["chicken dippers"]],
  ["Frozen Southern Fried Chicken", "450g", ["chicken strips"]],
  ["Goodfellas Margherita Pizza", "345g", ["frozen pizza", "margherita"]],
  ["Chicago Town Pepperoni Pizza", "630g", ["pepperoni pizza"]],
  ["Dr Oetker Ristorante Pizza", "320g", ["ristorante pizza"]],
  ["Vanilla Ice Cream Tub", "1L", ["carte dor", "kellys ice cream", "ice cream"]],
  ["Ben & Jerrys Cookie Dough", "465ml", ["ben and jerrys"]],
  ["Magnum Classic Ice Cream", "4 pack", ["magnum"]],
  ["Yorkshire Puddings Frozen", "12 pack", ["aunt bessies yorkshire puddings"]],
  ["Frozen Roast Potatoes", "700g", ["aunt bessies roasties"]],
  ["Frozen Garlic Bread Slices", "260g", ["garlic slices"]],
  ["Frozen King Prawns", "300g", ["raw prawns"]],
  ["Frozen Quorn Sausages", "336g", ["veggie sausages"]],
]);

const SNACKS_ITEMS = buildCategory("Snacks", "snacks", [
  ["Walkers Ready Salted Crisps", "6 pack", ["walkers crisps", "crisps"]],
  ["Walkers Cheese & Onion Crisps", "6 pack", ["cheese and onion"]],
  ["Walkers Salt & Vinegar Crisps", "6 pack", ["salt and vinegar"]],
  ["Kettle Chips Lightly Salted", "130g", ["kettle crisps"]],
  ["Doritos Tangy Cheese", "180g", ["tortilla chips", "doritos"]],
  ["Pringles Original", "165g", ["pringles"]],
  ["McVities Digestive Biscuits", "360g", ["digestives", "biscuits"]],
  ["McVities Milk Chocolate Digestives", "266g", ["chocolate digestives"]],
  ["McVities Hobnobs", "255g", ["hobnobs"]],
  ["McVities Rich Tea Biscuits", "300g", ["rich tea"]],
  ["McVities Jaffa Cakes", "10 pack", ["jaffa cakes"]],
  ["Custard Creams", "300g", ["biscuits"]],
  ["Bourbon Creams", "296g", ["bourbon biscuits"]],
  ["Oreo Original Biscuits", "154g", ["oreos"]],
  ["Lotus Biscoff Biscuits", "250g", ["biscoff"]],
  ["Cadbury Dairy Milk Bar", "110g", ["dairy milk", "chocolate"]],
  ["Galaxy Smooth Milk Chocolate", "100g", ["galaxy chocolate"]],
  ["Lindt Excellence 70% Dark Chocolate", "100g", ["dark chocolate", "lindt"]],
  ["KitKat 4 Finger Multipack", "4 pack", ["kit kat"]],
  ["Maltesers Sharing Bag", "102g", ["maltesers"]],
  ["Haribo Starmix", "140g", ["haribo", "sweets"]],
  ["Roasted Salted Peanuts", "200g", ["kp peanuts", "nuts"]],
  ["Cashew Nuts", "150g", ["cashews"]],
  ["Almonds Whole", "200g", ["almonds"]],
  ["Hummus Classic", "200g", ["houmous", "dip"]],
  ["Guacamole", "150g", ["dip"]],
  ["Oatcakes", "250g", ["nairns oatcakes", "crackers"]],
  ["Jacobs Cream Crackers", "300g", ["cream crackers"]],
  ["Rice Cakes Lightly Salted", "130g", ["rice cakes"]],
  ["Popcorn Sweet & Salty", "100g", ["propercorn"]],
]);

const HOUSEHOLD_ITEMS = buildCategory("Household", "household", [
  ["Toilet Tissue 9 Rolls", "9 pack", ["toilet roll", "toilet paper", "andrex", "cushelle"]],
  ["Andrex Classic Clean Toilet Roll", "9 pack", ["andrex", "loo roll"]],
  ["Kitchen Roll 2 Pack", "2 rolls", ["plenty kitchen towel", "kitchen paper"]],
  ["Fairy Washing Up Liquid", "433ml", ["washing up liquid", "dish soap", "fairy liquid"]],
  ["Finish Dishwasher Tablets", "40 pack", ["dishwasher tabs", "finish"]],
  ["Fairy Platinum Dishwasher Pods", "32 pack", ["dishwasher tablets"]],
  ["Persil Bio Laundry Liquid", "870ml", ["washing liquid", "detergent", "persil"]],
  ["Ariel All-in-1 Laundry Pods", "25 pack", ["washing pods", "ariel"]],
  ["Comfort Fabric Conditioner", "900ml", ["fabric softener", "lenor"]],
  ["Dettol Antibacterial Surface Spray", "500ml", ["surface cleaner", "dettol"]],
  ["Flash All Purpose Cleaner", "1L", ["floor cleaner", "flash"]],
  ["Domestos Thick Bleach", "750ml", ["bleach", "toilet cleaner"]],
  ["Black Bin Liners", "20 pack", ["bin bags", "refuse sacks"]],
  ["Pedal Bin Liners", "40 pack", ["swing bin bags"]],
  ["Kitchen Foil", "10m", ["tin foil", "bacofoil"]],
  ["Cling Film", "30m", ["plastic wrap"]],
  ["Baking Parchment Paper", "10m", ["greaseproof paper"]],
  ["Sandwich Freezer Bags", "40 pack", ["zip bags"]],
  ["Carex Hand Wash", "250ml", ["liquid hand soap"]],
  ["Colgate Total Toothpaste", "75ml", ["toothpaste", "oral-b"]],
  ["Head & Shoulders Shampoo", "400ml", ["shampoo"]],
  ["Dove Body Wash", "450ml", ["shower gel"]],
  ["Facial Tissues Box", "80 sheets", ["kleenex tissues"]],
  ["AA Batteries", "8 pack", ["duracell aa"]],
  ["Cat Food Pouches", "12 pack", ["felix", "whiskas"]],
  ["Dog Food Tins", "6 pack", ["pedigree", "bakers"]],
]);

export const UK_GROCERY_CATALOG: UkCatalogItem[] = [
  ...BAKERY_ITEMS,
  ...DAIRY_ITEMS,
  ...FRUIT_VEG_ITEMS,
  ...MEAT_FISH_ITEMS,
  ...PANTRY_ITEMS,
  ...DRINKS_ITEMS,
  ...FROZEN_ITEMS,
  ...SNACKS_ITEMS,
  ...HOUSEHOLD_ITEMS,
];

function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9%]+/g, " ")
    .trim();
}

export function searchUkCatalog(query: string, limit = 8): UkCatalogItem[] {
  const normQuery = normalizeSearchText(query);
  if (!normQuery || limit <= 0) return [];

  const queryTokens = normQuery.split(" ").filter(Boolean);
  const scored: Array<{ item: UkCatalogItem; score: number }> = [];

  for (const item of UK_GROCERY_CATALOG) {
    const normName = normalizeSearchText(item.name);
    const normSize = item.typicalSize ? normalizeSearchText(item.typicalSize) : "";
    const normSynonyms = (item.synonyms ?? []).map(normalizeSearchText);
    const combined = `${normName} ${normSize} ${normSynonyms.join(" ")}`.trim();

    let score = 0;

    if (normName === normQuery) {
      score += 200;
    } else if (normName.startsWith(normQuery)) {
      score += 140;
    } else if (normName.includes(` ${normQuery}`)) {
      score += 110;
    } else if (normName.includes(normQuery)) {
      score += 85;
    }

    for (const syn of normSynonyms) {
      if (syn === normQuery) {
        score += 130;
      } else if (syn.startsWith(normQuery)) {
        score += 95;
      } else if (syn.includes(normQuery)) {
        score += 65;
      }
    }

    // Multi-word token matching (all query tokens must appear somewhere in name/size/synonyms)
    if (queryTokens.length > 1) {
      let matchedTokens = 0;
      let nameTokenMatches = 0;
      for (const token of queryTokens) {
        if (combined.includes(token)) {
          matchedTokens += 1;
          if (normName.includes(token)) {
            nameTokenMatches += 1;
          }
        }
      }
      if (matchedTokens === queryTokens.length) {
        score += 70 + nameTokenMatches * 15;
      } else if (score === 0 && matchedTokens > 0 && matchedTokens >= Math.ceil(queryTokens.length * 0.7)) {
        score += matchedTokens * 12;
      }
    } else if (score === 0 && combined.includes(normQuery)) {
      score += 40;
    }

    if (score > 0) {
      // Slightly prefer shorter canonical names on tie
      score -= Math.min(normName.length, 40) * 0.1;
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((entry) => entry.item);
}
