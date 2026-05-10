type FoodAvatarRule = {
  keywords: string[];
  icon: string;
};

const foodAvatarRules: FoodAvatarRule[] = [
  // Sushi / Japanese
  { keywords: ['sushi', 'roll', 'nigiri', 'sashimi', 'maki', 'temaki', 'uramaki'], icon: '🍣' },
  { keywords: ['ramen', 'udon', 'pho', 'noodle soup'], icon: '🍜' },
  { keywords: ['dumpling', 'gyoza', 'potsticker', 'wonton'], icon: '🥟' },

  // Seafood
  { keywords: ['fish', 'sea bass', 'branzino', 'snapper', 'halibut', 'cod', 'salmon', 'tuna', 'hamachi', 'trout', 'tilapia', 'swordfish', 'mahi', 'yellowtail', 'ahi', 'anchovy', 'sardine'], icon: '🐟' },
  { keywords: ['shrimp', 'prawn', 'scampi', 'gambas', 'camarones'], icon: '🦐' },
  { keywords: ['lobster', 'langosta'], icon: '🦞' },
  { keywords: ['crab', 'cangrejo'], icon: '🦀' },
  { keywords: ['oyster', 'clam', 'mussel', 'scallop'], icon: '🦪' },
  { keywords: ['ceviche', 'carpaccio', 'crudo', 'tartare', 'aguachile', 'poke', 'tiradito'], icon: '🐟' },

  // Chicken / Poultry
  { keywords: ['chicken', 'pollo', 'fried chicken', 'grilled chicken', 'wings', 'tenders', 'turkey', 'poultry'], icon: '🍗' },

  // Beef / Steak
  { keywords: ['steak', 'ribeye', 'sirloin', 'filet', 'beef', 'brisket', 'short rib', 'meatball', 'tenderloin', 'wagyu', 'prime rib', 'ropa vieja', 'vaca frita', 'churrasco', 'carne asada', 'picanha', 'bistec'], icon: '🥩' },
  { keywords: ['burger', 'hamburger', 'cheeseburger', 'hamburguesa'], icon: '🍔' },
  { keywords: ['pork', 'bacon', 'ham', 'sausage', 'chorizo', 'pancetta', 'prosciutto', 'salami', 'pepperoni'], icon: '🥓' },
  { keywords: ['ribs', 'carnitas', 'lechon', 'pernil', 'pulled pork', 'lamb', 'chop'], icon: '🍖' },

  // Tacos / Mexican / Latin Street Food
  { keywords: ['taco', 'tacos'], icon: '🌮' },
  { keywords: ['burrito', 'wrap'], icon: '🌯' },
  { keywords: ['quesadilla', 'arepa', 'flatbread', 'pupusa', 'gordita', 'sope', 'tostada'], icon: '🫓' },
  { keywords: ['nachos'], icon: '🧀' },
  { keywords: ['empanada', 'pastelito', 'croqueta'], icon: '🥟' },
  { keywords: ['tamale', 'tamal'], icon: '🫔' },

  // Pizza / Italian
  { keywords: ['pizza', 'margherita', 'calzone'], icon: '🍕' },
  { keywords: ['pasta', 'spaghetti', 'linguine', 'fettuccine', 'penne', 'ravioli', 'lasagna', 'gnocchi', 'rigatoni', 'tortellini', 'carbonara', 'alfredo', 'bolognese'], icon: '🍝' },
  { keywords: ['bread', 'toast', 'garlic bread', 'focaccia', 'ciabatta', 'baguette', 'naan', 'pita', 'sourdough', 'bruschetta', 'crostini'], icon: '🍞' },
  { keywords: ['croissant'], icon: '🥐' },

  // Rice / Grains / Bowls
  { keywords: ['rice', 'risotto', 'fried rice', 'arroz', 'congri', 'paella', 'biryani', 'grain bowl', 'bowl'], icon: '🍚' },
  { keywords: ['beans', 'bean', 'lentil', 'lentils', 'frijoles', 'habichuelas'], icon: '🫘' },

  // Soups / Stews
  { keywords: ['soup', 'sopa', 'bisque', 'broth', 'caldo', 'stew', 'chowder', 'gumbo', 'pozole', 'sancocho', 'ajiaco', 'minestrone', 'gazpacho', 'miso'], icon: '🍲' },

  // Salad / Vegetables
  { keywords: ['salad', 'ensalada', 'caesar', 'greens', 'kale', 'arugula', 'spinach', 'coleslaw'], icon: '🥗' },
  { keywords: ['avocado', 'guacamole'], icon: '🥑' },
  { keywords: ['broccoli', 'vegetable', 'veggie', 'asparagus', 'brussels sprouts', 'cauliflower', 'zucchini', 'eggplant'], icon: '🥦' },
  { keywords: ['corn', 'elote', 'esquite', 'maiz'], icon: '🌽' },
  { keywords: ['mushroom'], icon: '🍄' },

  // Potatoes / Root Vegetables
  { keywords: ['fries', 'french fries', 'potato', 'mashed potato', 'hash brown', 'papas fritas', 'tots', 'wedges'], icon: '🍟' },
  { keywords: ['sweet potato', 'yam', 'cassava', 'yuca'], icon: '🍠' },
  { keywords: ['plantain', 'platano', 'maduro', 'maduros', 'tostones', 'mariquitas'], icon: '🍌' },

  // Sandwiches / Wraps
  { keywords: ['sandwich', 'panini', 'melt', 'club', 'sub', 'slider'], icon: '🥪' },
  { keywords: ['hot dog', 'bratwurst', 'kielbasa'], icon: '🌭' },

  // Breakfast
  { keywords: ['egg', 'eggs', 'omelet', 'omelette', 'scramble', 'benedict', 'frittata', 'huevos'], icon: '🍳' },
  { keywords: ['pancake', 'pancakes', 'hotcake'], icon: '🥞' },
  { keywords: ['waffle', 'waffles', 'french toast'], icon: '🧇' },
  { keywords: ['bagel'], icon: '🥯' },

  // Desserts
  { keywords: ['cake', 'cheesecake', 'tiramisu', 'shortcake', 'tres leches', 'pastry', 'mousse', 'cannoli', 'baklava'], icon: '🍰' },
  { keywords: ['ice cream', 'gelato', 'sorbet', 'sundae', 'helado'], icon: '🍨' },
  { keywords: ['cookie', 'brownie', 'blondie', 'biscotti', 'macaron'], icon: '🍪' },
  { keywords: ['donut', 'doughnut', 'churro', 'churros'], icon: '🍩' },
  { keywords: ['flan', 'custard', 'pudding', 'natilla', 'creme brulee'], icon: '🍮' },
  { keywords: ['pie', 'tart'], icon: '🥧' },
  { keywords: ['chocolate', 'truffle', 'bonbon'], icon: '🍫' },
  { keywords: ['mochi', 'dango'], icon: '🍡' },

  // === BEVERAGES (specific first, generic later) ===

  // === ALCOHOL & LIQUOR (before non-alcoholic so mixed drinks match alcohol first) ===

  // Mixed drinks with spirits (before branded sodas/mixers)
  { keywords: ['vodka soda', 'vodka tonic', 'vodka cranberry', 'vodka redbull', 'vodka red bull', 'vodka lemonade', 'vodka sprite', 'vodka coke', 'screwdriver', 'cape cod', 'greyhound', 'sea breeze', 'bay breeze', 'madras'], icon: '🥃' },
  { keywords: ['whiskey coke', 'whiskey cola', 'whiskey ginger', 'whiskey soda', 'whisky coke', 'whisky soda', 'bourbon coke', 'bourbon ginger', 'jack and coke', 'jack coke', 'crown and coke'], icon: '🥃' },
  { keywords: ['gin and tonic', 'gin tonic', 'gin fizz', 'gin soda', 'gin rickey', 'gin and juice'], icon: '🥃' },
  { keywords: ['rum and coke', 'rum coke', 'rum punch', 'rum runner', 'dark and stormy', 'cuba libre'], icon: '🍹' },
  { keywords: ['tequila soda', 'tequila sunrise', 'paloma', 'ranch water'], icon: '🍹' },

  // Beer
  { keywords: ['beer', 'draft beer', 'lager', 'ale', 'ipa', 'double ipa', 'pilsner', 'stout', 'porter', 'hefeweizen', 'wheat beer', 'pale ale', 'amber ale', 'blonde ale', 'brown ale', 'sour beer', 'guinness', 'modelo', 'corona', 'stella', 'heineken', 'budweiser', 'bud light', 'coors', 'michelob', 'miller lite'], icon: '🍺' },

  // Wine
  { keywords: ['wine', 'red wine', 'white wine', 'rose', 'rosé', 'pinot noir', 'cabernet', 'cabernet sauvignon', 'merlot', 'malbec', 'zinfandel', 'syrah', 'shiraz', 'chianti', 'tempranillo', 'sangiovese', 'chardonnay', 'sauvignon blanc', 'pinot grigio', 'riesling', 'moscato', 'viognier'], icon: '🍷' },

  // Champagne / sparkling wine
  { keywords: ['champagne', 'sparkling wine', 'prosecco', 'cava', 'brut', 'mimosa', 'bellini'], icon: '🥂' },

  // Sake
  { keywords: ['sake', 'nigori', 'junmai', 'ginjo', 'daiginjo', 'hot sake', 'cold sake'], icon: '🍶' },

  // Cocktails - classic / spirit-forward
  { keywords: ['cocktail', 'martini', 'espresso martini', 'mocha martini', 'manhattan', 'negroni', 'old fashioned', 'cosmo', 'cosmopolitan', 'boulevardier', 'vesper', 'gibson', 'dirty martini', 'hotel nacional', 'butterfly effect'], icon: '🍸' },

  // Cocktails - tropical / citrus / mixed
  { keywords: ['margarita', 'marg', 'daiquiri', 'mai tai', 'pina colada', 'piña colada', 'mojito', 'spritz', 'aperol spritz', 'mezcal margarita', 'whiskey sour', 'amaretto sour', 'sidecar'], icon: '🍹' },

  // Whiskey / bourbon / scotch
  { keywords: ['whiskey', 'whisky', 'bourbon', 'scotch', 'rye', 'irish whiskey', 'jack daniels', 'jameson', 'maker s mark', 'makers mark', 'woodford reserve', 'bulleit', 'glenlivet', 'macallan'], icon: '🥃' },

  // Tequila / mezcal
  { keywords: ['tequila', 'reposado', 'anejo', 'añejo', 'blanco tequila', 'blanco', 'mezcal', 'don julio', 'patron', 'patrón', 'casamigos', 'clase azul', 'herradura', 'espolon', 'casa noble', 'milagro', 'hornitos', 'el jimador', 'fortaleza', 'tres generaciones', 'dobel', 'cenote'], icon: '🥃' },

  // Rum
  { keywords: ['rum', 'dark rum', 'white rum', 'spiced rum', 'bacardi', 'captain morgan'], icon: '🥃' },

  // Vodka
  { keywords: ['vodka', 'titos', 'tito s', 'grey goose', 'ketel one', 'absolut', 'belvedere'], icon: '🥃' },

  // Gin
  { keywords: ['gin', 'hendricks', 'hendrick s', 'bombay', 'bombay sapphire', 'tanqueray', 'beefeater'], icon: '🥃' },

  // Brandy / Cognac
  { keywords: ['brandy', 'cognac', 'hennessy', 'remy martin', 'rémy martin', 'courvoisier'], icon: '🥃' },

  // Aperitifs / liqueurs / digestifs
  { keywords: ['aperol', 'campari', 'amaro', 'vermouth', 'amaretto', 'baileys', 'kahlua', 'cointreau', 'grand marnier', 'frangelico', 'sambuca', 'chartreuse', 'fernet'], icon: '🍸' },

  // Hard seltzer / canned alcoholic drinks
  { keywords: ['hard seltzer', 'white claw', 'truly', 'high noon', 'canned cocktail'], icon: '🥤' },

  // Sangria / punch
  { keywords: ['sangria', 'punch'], icon: '🍷' },

  // === NON-ALCOHOLIC DRINKS ===

  // Soft drinks / soda
  { keywords: ['diet coke', 'coke zero', 'cherry coke', 'coca cola', 'coke', 'diet pepsi', 'pepsi zero', 'pepsi', 'sprite', 'sprite zero', '7up', 'dr pepper', 'diet dr pepper', 'root beer', 'ginger ale', 'fanta', 'orange soda', 'cream soda', 'mountain dew', 'diet mountain dew', 'rc cola'], icon: '🥤' },

  // Sparkling water / tonic / soda water
  { keywords: ['sparkling water', 'soda water', 'tonic water', 'tonic', 'club soda', 'mineral water', 'san pellegrino', 'sanpellegrino', 'perrier', 'topo chico'], icon: '💧' },

  // Lemonade / citrus drinks
  { keywords: ['lemonade', 'limeade', 'arnold palmer'], icon: '🍋' },

  // Juice
  { keywords: ['orange juice', 'apple juice', 'cranberry juice', 'pineapple juice', 'grapefruit juice', 'tomato juice', 'juice'], icon: '🧃' },

  // Smoothies / shakes
  { keywords: ['smoothie', 'protein shake', 'shake', 'milkshake', 'malt'], icon: '🥤' },

  // Coffee drinks
  { keywords: ['cold brew', 'nitro cold brew', 'espresso', 'americano', 'cappuccino', 'latte', 'mocha', 'macchiato', 'flat white', 'coffee', 'affogato'], icon: '☕' },

  // Tea drinks
  { keywords: ['iced tea', 'green tea', 'black tea', 'earl grey', 'chai', 'matcha', 'tea'], icon: '🍵' },

  // Energy drinks
  { keywords: ['red bull', 'monster', 'energy drink', 'celsius', 'rockstar'], icon: '⚡' },

  // Mocktails / non-alcoholic mixed drinks
  { keywords: ['mocktail', 'virgin mojito', 'virgin margarita', 'zero proof', 'non alcoholic cocktail', 'nonalcoholic cocktail', 'seedlip', 'athletic brewing', 'heineken 0', 'guinness 0'], icon: '🍹' },

  // Water fallback
  { keywords: ['water', 'still water'], icon: '💧' },

  // Generic drink fallback
  { keywords: ['soft drink', 'soda', 'cola', 'beverage', 'drink'], icon: '🥤' },

  // Cheese
  { keywords: ['cheese', 'queso', 'brie', 'cheddar', 'gouda', 'parmesan', 'burrata', 'mozzarella', 'manchego'], icon: '🧀' },

  // Curry / Indian
  { keywords: ['curry', 'tikka', 'masala', 'tandoori', 'dal', 'vindaloo', 'korma'], icon: '🍛' },

  // Generic restaurant food fallbacks
  { keywords: ['appetizer', 'starter', 'small plate'], icon: '🍽️' },
  { keywords: ['entree', 'main course', 'main'], icon: '🍽️' },
];

function normalizeFoodText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getFoodAvatar(itemName: string): string {
  const normalizedName = normalizeFoodText(itemName);

  for (const rule of foodAvatarRules) {
    const hasMatch = rule.keywords.some((keyword) =>
      normalizedName.includes(normalizeFoodText(keyword))
    );

    if (hasMatch) {
      return rule.icon;
    }
  }

  return '🍽️';
}
