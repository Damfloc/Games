/**
 * Shared word bank (Charades, Pictionary). Categorized prompt lists.
 * Defines the global WORD_CATEGORIES.
 */
const WORD_CATEGORIES = {
  movies: {
    name: "Movies & TV",
    icon: "🎬",
    words: [
      "Harry Potter", "Jurassic Park", "Titanic", "Star Wars",
      "The Lion King", "Stranger Things", "SpongeBob",
      "Barbie", "Frozen", "The Matrix", "Finding Nemo", "Avatar",
      "Ghostbusters", "The Avengers", "Toy Story", "Home Alone",
      "Lord of the Rings", "Pirates of the Caribbean", "E.T.",
      "Back to the Future", "Grease", "Jaws", "The Simpsons", "Game of Thrones",
      "Mary Poppins", "The Hunger Games", "Men in Black", "Twilight",
      "The Wizard of Oz", "Squid Game", "Mission: Impossible", "The Incredibles", "Transformers",
      "Godzilla", "Oppenheimer", "Top Gun",
      "Guardians of the Galaxy",
      "The Flash", "Wonder Woman",
      "Super Mario Bros", "Monsters, Inc.", "Up", "Inside Out",
      "Coco", "Ratatouille", "Cars", "WALL-E", "Aladdin",
      "Beauty and the Beast", "The Little Mermaid", "Mulan", "Moana", "Encanto",
      "Tangled", "Zootopia", "Kung Fu Panda", "How to Train Your Dragon", "Madagascar",
      "Despicable Me", "Minions", "Ice Age", "Nightmare Before Christmas", "Coraline",
      "The Addams Family", "Scooby-Doo", "Tom and Jerry", "Detective Pikachu", "Ninja Turtles",
      "The Office", "Friends", "Breaking Bad", "Better Call Saul", "The Walking Dead",
      "Peaky Blinders", "Euphoria", "Ted Lasso", "The Mandalorian", "Doctor Who",
      "The Big Bang Theory", "Modern Family", "Brooklyn Nine-Nine", "Parks and Recreation", "Grey's Anatomy",
      "The Crown", "Bridgerton", "Cobra Kai", "Money Heist", "Alice in Wonderland",
      "The Karate Kid", "Rocky", "Creed", "Cast Away",
      "The Terminator", "Alien", "Predator", "Fight Club", "The Shining",
      "Psycho", "A Quiet Place", "Scream", "Halloween",
      "The Truman Show", "Legally Blonde", "Mean Girls", "Clueless",
      "The Breakfast Club", "Groundhog Day", "Ghost", "Dirty Dancing",
      "Footloose", "La La Land", "The Greatest Showman", "Mamma Mia!", "School of Rock",
      "Pitch Perfect", "Elf", "The Polar Express", "Dune",
      "Interstellar", "Inception", "Gravity", "Planet of the Apes",
      "The Twilight Zone", "WandaVision", "The Bear", "Succession", "Severance",
      "The Last of Us", "The White Lotus", "Abbott Elementary", "Yellowstone", "The Boys",
      "Invincible", "Arcane", "Loki", "House of the Dragon", "Knives Out",
      "Glass Onion", "The Wolf of Wall Street", "Pulp Fiction", "The Godfather",
      "Goodfellas", "Gladiator", "Braveheart", "Shawshank Redemption", "Saving Private Ryan",
      "National Treasure", "Fast & Furious", "Taken", "Die Hard",
      "Speed", "Zoolander", "Step Brothers", "Superbad",
      "Anchorman", "The Hangover", "Dumb and Dumber", "The Mask",
      "Night at the Museum", "Singin' in the Rain", "Wicked", "Wonka"
    ]
  },
  animals: {
    name: "Animals & Wildlife",
    icon: "🦁",
    words: [
      "Penguin", "Kangaroo", "Flamingo", "Chameleon", "Sloth",
      "Jellyfish", "Gorilla", "T-Rex", "Ostrich", "Dolphin",
      "Flying Squirrel", "Peacock", "Crocodile", "Cheetah", "Beaver",
      "Bat", "Giraffe", "Mosquito", "Crab", "Octopus",
      "Sea Turtle", "Koala", "Frog", "Skunk", "Woodpecker",
      "Kitten", "Goldfish", "Hamster", "Hyena", "Rattlesnake",
      "Walrus", "Panda", "Hippo", "Seahorse", "Camel",
      "Chimpanzee", "Lobster", "Pigeon", "Hummingbird", "Hedgehog",
      "Polar Bear", "Bald Eagle", "Shark", "Stingray", "Electric Eel",
      "Hammerhead Shark", "Blue Whale", "Killer Whale", "Narwhal", "Pelican",
      "Toucan", "Seagull", "Owl", "Turkey", "Rooster",
      "Hen", "Vulture", "Parrot", "Duck", "Goose",
      "Swan", "Platypus", "Armadillo", "Anteater", "Porcupine",
      "Meerkat", "Badger", "Otter", "Raccoon", "Squirrel",
      "Wolverine", "Grizzly Bear", "Snow Leopard", "Jaguar", "Black Panther",
      "Lion", "Tiger", "Zebra", "Rhino", "Elephant",
      "Warthog", "Baboon", "Lemur", "Monkey", "Bull",
      "Mountain Goat", "Llama", "Alpaca", "Sheep", "Cow",
      "Pig", "Horse", "Donkey", "Tortoise", "Komodo Dragon",
      "Iguana", "Gecko", "Alligator", "Cobra", "Anaconda",
      "Python", "Tarantula", "Scorpion", "Praying Mantis", "Bumblebee",
      "Butterfly", "Caterpillar", "Centipede", "Earthworm", "Snail",
      "Firefly", "Grasshopper", "Cricket", "Flea", "Ladybug",
      "Piranha", "Pufferfish", "Swordfish", "Starfish", "Clownfish",
      "Giant Squid", "Clam", "Sea Lion", "Seal", "Cat",
      "Dog", "Puppy", "Chihuahua", "Husky", "Golden Retriever",
      "Bulldog", "Dalmatian", "Pug", "Crow", "Raven",
      "Canary", "Mole", "Gopher", "Moose", "Gazelle",
      "Buffalo", "Chipmunk", "Orangutan", "Tasmanian Devil", "Coyote",
      "Fox", "Manatee", "Dung Beetle", "Wolf", "Dragonfly"
    ]
  },
  food: {
    name: "Food & Cooking",
    icon: "🍕",
    words: [
      "Spaghetti", "Pancakes", "Ice Cream", "Peeling an Onion", "Hot Soup",
      "Sour Lemon", "Grilling Burgers", "Bubble Gum", "Birthday Cake", "Sushi",
      "Tacos", "Milkshake", "Popcorn", "Chocolate Fondue",
      "Popping Champagne", "Roasting Marshmallows", "Pizza", "Hot Chili Pepper", "Coffee",
      "Cotton Candy", "Hot Dog", "Banana", "Waffles", "Sour Milk",
      "Burrito", "Doughnut", "Toast", "Chicken Wings", "French Fries",
      "Kneading Dough", "Cracking an Egg", "Brain Freeze", "Corn on the Cob", "Ketchup Bottle",
      "Tossing Pizza", "Watermelon", "Pickle Jar", "Ramen", "Bobbing for Apples",
      "Lollipop", "Chips & Guacamole", "Peeling an Orange", "Cracking Peanuts", "S'mores",
      "Afternoon Tea", "Gingerbread House", "Roast Turkey", "Maple Syrup", "Salt Bae",
      "Cereal & Milk", "Boba Tea", "Fortune Cookie", "Oreos & Milk", "BBQ Ribs",
      "Crème Brûlée", "Wedding Cake", "Sunflower Seeds", "Churros", "Cocktail Shaker",
      "Wine Tasting", "Cheese Fondue", "Poutine", "Soft Pretzel", "Crispy Bacon",
      "Hot Chocolate", "Wasabi", "Licking the Bowl", "Ring Pop", "Dumplings",
      "Hot Pocket", "Shaken Soda Can", "Jawbreaker", "Pop Rocks", "String Cheese",
      "Meatball Sub", "French Toast", "Burnt Toast", "Jelly Doughnut", "Nutella",
      "Fried Shrimp", "Baked Potato", "Hot Sauce", "PB&J Sandwich", "Apple Pie",
      "Nachos", "Guacamole", "Bagel & Cream Cheese", "Smoothie", "Espresso",
      "Fried Chicken", "Grilled Cheese", "Ice Cream Cone", "Gummy Bears", "Candy Cane",
      "Cupcake", "Cheeseburger", "Mac and Cheese", "Candy Apple", "Avocado Toast",
      "Tiramisu", "Lasagna", "Omelet", "Tater Tots", "Apple Fritter",
      "Croissant", "Cheesecake", "Fish and Chips", "Clam Chowder", "Cinnamon Roll",
      "Mashed Potatoes", "Caesar Salad", "Carrot Cake", "Brownies", "Milk and Cookies",
      "Sausage", "Fruit Salad", "Banana Split", "Sundae", "Root Beer Float",
      "Pretzel Bites", "Chicken Nuggets", "Quesadilla", "Chili Con Carne", "Dim Sum",
      "Falafel", "Shawarma", "Crepes", "Fondue", "Pigs in a Blanket",
      "Fudge", "Toffee", "Pecan Pie", "Chocolate Chip Cookie", "Guacamole & Chips"
    ]
  },
  actions: {
    name: "Actions & Sports",
    icon: "⚽",
    words: [
      "Surfing", "Moonwalk", "Tightrope Walking", "Sumo Wrestling", "Rock Climbing",
      "Juggling", "Skydiving", "Bowling", "Playing Violin", "Arm Wrestling",
      "Sneezing", "Hurricane Wind", "Figure Skating", "Jackhammer", "Karate Chop",
      "Roller Coaster", "Scuba Diving", "Changing a Diaper", "Zombie Walk", "Mechanical Bull",
      "Weightlifting", "Golfing", "High Jump", "Playing Tennis", "High Heels",
      "DJ Scratching", "Winning the Lottery", "Hula Hoop", "Milking a Cow", "The Macarena",
      "Walking a Big Dog", "Fencing", "Ballet", "Painting", "Bungee Jumping",
      "Skateboarding", "Dodging Lasers", "Water Skiing", "Pole Vault", "Boxing",
      "Swatting a Mosquito", "Putting on Mascara", "Stepping on a Lego", "Stubbing a Toe", "Slipping on Ice",
      "Shoveling Snow", "Catching a Fly", "Leaf Blower", "Tight Jeans", "Building Furniture",
      "Parallel Parking", "Running on Treadmill", "Stuck in Elevator", "Spider Web", "Walking into Glass",
      "Folding a Sheet", "Popping a Balloon", "Singing in Shower", "Airport Sprint", "Slow Motion Run",
      "The Worm", "Disco Dancing", "Salsa Dancing", "Sword Fight", "Archery",
      "Defusing a Bomb", "Moon Landing", "Kayaking", "Synchronized Swimming",
      "Slam Dunk", "Soccer Goal", "Home Run", "Dodgeball", "Air Guitar",
      "Playing Drums", "The Floss Dance", "The Robot", "Trapped in Box", "Bathroom Line",
      "Sneaking in Late", "Dropping Your Phone", "Squeaky Shoes", "Bad Haircut", "Cold Shower",
      "Playing Twister", "Eyelash in Eye", "Runaway Ball", "Runway Model", "TikTok Dance",
      "Ping Pong", "Musical Chairs", "Swimming with Sharks", "Falling Asleep", "Rock in Shoe",
      "Hot Sand", "Invisible Stairs", "Cartwheel", "Tug of War", "Ice Skating",
      "Horseback Riding", "Fishing", "Snowboarding", "Rowing a Boat", "Yoga",
      "Jump Rope", "Rock Paper Scissors", "Playing Piano", "Taking a Selfie", "Opening a Gift",
      "Sunbathing", "Waking Up", "Brushing Teeth", "Ironing Clothes", "Washing Dishes",
      "Raking Leaves", "Mowing the Lawn", "Walking on Coals", "Jumping on Bed", "Blowing Bubbles",
      "Flying a Kite", "Playing Hopscotch", "Skipping Stones", "Baking Cookies", "Shaving Beard",
      "Walking a Cat", "Catching Snowflakes", "Roasting Campfire", "Building Snowman", "Sneaking Snacks"
    ]
  },
  characters: {
    name: "Characters & Roles",
    icon: "🚀",
    words: [
      "Sherlock Holmes", "Ninja", "Pirate", "Astronaut", "Dracula",
      "Santa Claus", "Albert Einstein", "Super Mario", "Gandalf", "Tarzan",
      "King Kong", "The Queen", "James Bond", "Mummy", "Statue of Liberty",
      "Robin Hood", "Frankenstein", "Rock Star", "Knight", "Fortune Teller",
      "Clown", "Lumberjack", "Gordon Ramsay", "Traffic Cop", "Caveman",
      "Mermaid", "Robot", "Superman", "Surgeon", "Opera Singer",
      "Paparazzi", "Pro Wrestler", "Mime", "Bodybuilder", "Flight Attendant",
      "Auctioneer", "Lifeguard", "Secret Service", "Cowboy", "Cheerleader",
      "Matador", "Samurai", "Viking", "Pharaoh",
      "Zeus", "Medusa", "Zombie",
      "Werewolf", "Witch", "Tooth Fairy", "Easter Bunny", "Leprechaun",
      "Cupid", "Cinderella", "Snow White", "Pinocchio", "Peter Pan",
      "Captain Hook", "Tinker Bell", "Zorro", "Indiana Jones", "Luke Skywalker",
      "Darth Vader", "Yoda", "The Joker", "Batman", "Harley Quinn",
      "Thor", "The Hulk", "Iron Man", "Captain America",
      "Groot", "Gollum", "Voldemort", "Dumbledore",
      "Jack Sparrow", "Willy Wonka", "Wednesday Addams", "Austin Powers", "Katniss Everdeen",
      "Neo", "John Wick", "Shrek",
      "Princess Fiona", "Buzz Lightyear", "Woody", "Elsa", "Cruella de Vil",
      "Maui", "Chewbacca", "Beetlejuice", "The Grinch",
      "Edward Scissorhands", "Ace Ventura", "Legolas", "Forrest Gump",
      "Tom Hanks (Cast Away)", "Rocky Balboa", "Mr. Bean", "Napoleon Dynamite", "Dwight Schrute",
      "Michael Scott", "Kermit the Frog", "Miss Piggy", "Cookie Monster", "Big Bird",
      "Gru", "Minion", "Lightning McQueen", "Mike Wazowski", "Aquaman",
      "Ant-Man", "Winnie the Pooh", "Eeyore", "Tigger", "Puss in Boots",
      "Scarecrow", "Tin Man", "Cowardly Lion", "Pennywise",
      "Ghostface", "Freddy Krueger", "Doc Brown", "Marty McFly", "Ferris Bueller",
      "Darth Maul", "Obi-Wan Kenobi", "Ken", "Spider-Man",
      "Black Widow", "Deadpool", "Doctor Strange", "Princess Leia"
    ]
  },
  objects: {
    name: "Objects & Things",
    icon: "💡",
    words: [
      "Telescope", "Helicopter", "Chainsaw", "Unicycle", "Robot Vacuum",
      "Yo-Yo", "Drone", "Metal Detector", "Time Machine", "Boomerang",
      "Hoverboard", "Jack-in-the-Box", "Stethoscope", "Lawnmower", "Electric Toothbrush",
      "Umbrella", "Pogo Stick", "Alarm Clock", "Microscope", "Submarine",
      "Fireworks", "Boombox", "Compass", "Typewriter", "Washing Machine",
      "Cuckoo Clock", "Parachute", "Swiss Army Knife", "Megaphone", "Ceiling Fan",
      "Slinky", "Vending Machine", "Slot Machine", "Pinball Machine", "Piano",
      "Electric Guitar", "Drum Set", "Bagpipes", "Accordion", "Snowblower",
      "Blender", "Toaster", "Microwave", "Hair Dryer", "Curling Iron",
      "Vacuum Cleaner", "Disco Ball", "Lava Lamp", "Newton's Cradle", "Magic 8-Ball",
      "Rubik's Cube", "Trampoline", "Inflatable Tube Guy", "Fire Hydrant", "Water Gun",
      "Kaleidoscope", "Polaroid Camera", "Record Player", "Payphone", "ATM",
      "Escalator", "Revolving Door", "Windmill", "Ferris Wheel", "Bumper Cars",
      "Steam Train", "Hot Air Balloon", "Segway", "Forklift", "Wheelbarrow",
      "Cement Mixer", "Bulldozer", "Anchor", "Space Shuttle", "Satellite",
      "Paraglider", "Hamster Wheel", "Mousetrap", "Fire Extinguisher", "Shopping Cart",
      "Grandfather Clock", "Hourglass", "Periscope", "Strobe Light", "Metronome",
      "Walkie Talkie", "Night Vision Goggles", "Pressure Cooker", "Rotary Phone", "Garbage Disposal",
      "Barometer", "Tuning Fork", "Prism", "Catapult", "Crossbow",
      "Trebuchet", "Whistle", "Traffic Light", "Parking Meter", "Baggage Carousel",
      "Barcode Scanner", "Jumper Cables", "Air Mattress", "Bubble Wrap", "Lawn Sprinkler",
      "Garden Hose", "Gas Pump", "Can Opener", "Handcuffs", "Karaoke Machine",
      "Pencil Sharpener", "Pocket Watch", "Dental Floss", "Magnifying Glass", "Rubber Duck",
      "Slingshot", "Kazoo", "Hammock", "Bunk Bed", "Gumball Machine",
      "Windshield Wipers", "Flashlight", "Suitcase", "Thermometer", "Bicycle",
      "Skateboard", "Roller Skates", "Frisbee", "Kite", "Lantern",
      "Candle", "Mirror", "Scissors", "Clock", "Camera",
      "Guitar", "Violin", "Trumpet", "Trombone", "Microphone",
      "Headphones", "Sleeping Bag", "Tent", "Backpack", "Fishing Rod"
    ]
  }
};

/**
 * Pictionary prompt pools (drawing board game). Built from WORD_CATEGORIES plus extra words.
 * Franchise / brand / character names are left out because they are unfair to draw.
 * Keys: things, creatures, moves, brain, grab  (each an array of strings).
 */
const PICTIONARY_WORDS = (function() {
  const W = (typeof WORD_CATEGORIES !== "undefined") ? WORD_CATEGORIES : {};
  const SKIP = [
    "Rubik's Cube", "Magic 8-Ball", "Segway", "Slinky", "Polaroid Camera", "Jack-in-the-Box", "Inflatable Tube Guy",
    "Barometer", "Trebuchet", "Tuning Fork", "Barcode Scanner", "Night Vision Goggles", "Newton's Cradle",
    "TikTok Dance", "The Floss Dance", "The Macarena", "The Robot", "The Worm", "Playing Twister", "Walking into Glass",
    "Dodging Lasers", "Runaway Ball", "Runway Model", "Squeaky Shoes", "Bad Haircut", "Cold Shower", "Eyelash in Eye",
    "Rock in Shoe", "Hot Sand", "Invisible Stairs", "Airport Sprint", "Slow Motion Run", "Bathroom Line", "Trapped in Box",
    "Hurricane Wind", "Tight Jeans", "High Heels", "Spider Web", "Moon Landing", "Winning the Lottery", "Disco Dancing",
    "Oreos & Milk", "Nutella", "Salt Bae", "Ring Pop", "Pop Rocks", "Hot Pocket", "Jawbreaker", "Poutine", "Wasabi",
    "Tasmanian Devil", "Black Panther", "Python", "Defusing a Bomb", "Changing a Diaper", "Zombie Walk", "Mechanical Bull",
    "Guacamole & Chips", "Chips & Guacamole"
  ].map(s => s.toLowerCase());
  const skip = new Set(SKIP);

  function pool(keys, extra) {
    const seen = new Set();
    const out = [];
    keys.forEach(k => { if (W[k] && W[k].words) W[k].words.forEach(w => add(w)); });
    (extra || []).forEach(w => add(w));
    function add(w) {
      const l = String(w).toLowerCase();
      if (skip.has(l) || seen.has(l)) return;
      seen.add(l);
      out.push(w);
    }
    return out;
  }

  return {
    things: pool(["objects"], [
      "Teapot", "Ladder", "Key", "Padlock", "Spoon", "Crown", "Treasure Chest", "Wizard Hat", "Bookshelf", "Snow Globe",
      "Piggy Bank", "Birdhouse", "Rocking Chair", "Toolbox", "Paintbrush", "Light Bulb", "Wristwatch", "Sandcastle",
      "Picnic Basket", "Weather Vane", "Teddy Bear", "Gift Box", "Treasure Map", "Pirate Ship", "Spaceship", "Football",
      "Sailboat", "Bell", "Broom", "Bucket", "Fork", "Drawbridge", "Rocket", "Calculator",
      "Umbrella", "Hammock", "Kite", "Lantern", "Magnifying Glass", "Microscope", "Telescope", "Headphones", "Backpack", "Scissors", "Stapler", "Hourglass", "Candle", "Anchor", "Trophy", "Robot", "Skateboard", "Bicycle", "Helicopter", "Hot Air Balloon", "Submarine", "Tractor", "Fire Truck", "Wheelbarrow", "Mailbox", "Alarm Clock", "Toothbrush", "Hair Dryer", "Vacuum Cleaner", "Washing Machine", "Fishing Rod", "Tent", "Sleeping Bag", "Guitar", "Drum", "Trumpet", "Piano", "Microphone", "Camera", "Globe", "Chess Board", "Dice", "Yo-Yo", "Balloon", "Pinwheel", "Swing", "Slide", "Trampoline", "Paper Airplane", "Envelope"
    ]),
    creatures: pool(["animals"], [
      "Lighthouse", "Castle", "Volcano", "Desert Island", "Igloo", "Pyramid", "Waterfall", "Haunted House", "Treehouse",
      "Skyscraper", "Campsite", "Playground", "Library", "Airport", "Farm", "Cave", "Rainforest", "Beach", "Bridge",
      "Dragon", "Unicorn", "Phoenix", "Yeti", "Sea Monster", "Ghost", "Alien", "Vampire Bat", "Scarecrow", "Circus Tent",
      "Train Station", "Mountain Cabin", "Zoo", "Lake", "Island",
      "Mermaid", "Robot Dog", "Mummy", "Witch", "Wizard", "Knight", "Pirate", "Astronaut", "Ninja", "Cowboy", "Superhero", "Lighthouse Keeper", "Snail", "Octopus", "Jellyfish", "Penguin", "Flamingo", "Peacock", "Kangaroo", "Giraffe", "Hedgehog", "Owl", "Bat", "Crab", "Seahorse", "Turtle", "Frog", "Bee", "Ladybug", "Butterfly", "Hospital", "Bakery", "Museum", "Stadium", "Windmill", "Barn", "Bowling Alley", "Swimming Pool", "Ferris Wheel", "Roller Coaster"
    ]),
    moves: pool(["actions"], [
      "Sleeping", "Crying", "Laughing", "Swimming", "Digging", "Climbing", "Whispering", "Sweeping", "Knitting", "Hiccuping",
      "Yawning", "Stretching", "Waving", "Typing", "Shivering", "Tiptoeing", "Hugging", "Dancing", "Pushing a Cart",
      "Carrying Groceries", "Planting a Tree", "Hanging a Picture", "Painting a Fence", "Reading a Book", "Counting Sheep",
      "Juggling", "Skiing", "Surfing", "Fishing", "Bowling", "Ice Skating", "Jumping Rope", "Brushing Teeth", "Taking a Selfie", "Blowing Bubbles", "Flying a Kite", "Building a Snowman", "Walking the Dog", "Riding a Horse", "Rowing a Boat", "Lifting Weights", "Doing Yoga", "Playing Golf", "Shooting Hoops", "Ironing", "Baking a Cake", "Mowing the Lawn", "Washing Dishes", "Sneezing", "Snoring", "Tying Shoes", "Pitching a Tent", "Roasting Marshmallows", "Making a Wish", "Taking a Bath"
    ]),
    grab: pool(["food"], [
      "Rainbow", "Snowflake", "Thunderstorm", "Sunrise", "Mountain", "Tornado", "Crescent Moon", "Sunglasses", "Raincoat",
      "Mittens", "Top Hat", "Flip Flops", "Necklace", "Necktie", "Sock", "Shoelace", "Elbow", "Fingerprint", "Eyebrow",
      "Skeleton", "Birthday Party", "Campfire", "Snowman", "Sunflower", "Cactus", "Palm Tree", "Four-Leaf Clover",
      "Pumpkin", "Seashell", "Feather", "Compass Rose", "Treasure", "Igloo Door", "Spider", "Footprint", "Heart", "Star",
      "Pizza", "Hamburger", "Hot Dog", "Taco", "Ice Cream Cone", "Donut", "Cupcake", "Popcorn", "Pancakes", "Spaghetti", "Sushi", "Watermelon", "Pineapple", "Banana", "Cherry", "Carrot", "Corn", "Broccoli", "Cheese", "Sandwich", "Pretzel", "Lollipop", "Milkshake", "Waffle", "Egg", "Lightning", "Cloud", "Iceberg", "Moon", "Comet", "Planet", "Mushroom", "Leaf", "Acorn", "Rose", "Tulip", "Nose", "Hand", "Tooth", "Glasses", "Crown Jewels", "Scarf", "Boot", "Bow Tie", "Wedding Cake"
    ]),
    brain: [
      "Traffic Jam", "Stage Fright", "Time Flies", "Jet Lag", "Brainstorm", "Rainy Day", "Daydream", "Peer Pressure",
      "Gold Medal", "Fire Drill", "Group Hug", "Wild Goose Chase", "Butterflies in Stomach", "Sleepwalking", "Hot Potato",
      "Writer's Block", "Déjà Vu", "Blind Date", "Cold Feet", "Cloud Nine", "Black Sheep", "Piece of Cake", "Raining Cats and Dogs",
      "Elephant in the Room", "Bull in a China Shop", "Early Bird", "Night Owl", "Couch Potato", "Cry Over Spilled Milk",
      "Falling Behind", "Climbing the Ladder", "Burning Bridges", "Break the Ice", "Under the Weather", "Bucket List",
      "Rush Hour", "Culture Shock", "Beginner's Luck", "Dark Horse", "Lost in Translation", "Missing Piece", "Tug of Love",
      "Peace Treaty", "Optical Illusion", "Gravity", "Echo", "Memory Lane", "Homesick", "Survival of the Fittest",
      "Social Distancing", "Green with Envy", "Seeing Double", "Spring Cleaning", "Midlife Crisis", "Power Nap",
      "Procrastination", "Photosynthesis", "Static Electricity", "Time Zone", "Pen Pal", "Road Trip", "Plot Twist",
      "Happy Ending", "Stand-Up Comedy", "Fashion Statement", "Brain Freeze", "Secret Admirer", "Sneak Preview",
      "Slippery Slope", "Vicious Circle", "Fish Out of Water", "Walking on Eggshells", "Hide and Seek", "Low Battery",
      "Rock Bottom", "Fresh Start", "Wishful Thinking", "Tip of the Iceberg", "Cabin Fever", "Home Sweet Home",
      "Full Moon", "Ghost Town",
      "Big Bang", "Bookworm", "Heartbreak", "Sweet Tooth", "Couch Surfing", "Night Shift", "Love at First Sight", "Once in a Blue Moon", "Head in the Clouds", "Cat Nap", "Snowball Effect", "Domino Effect", "Time Travel", "Speed Limit", "Dead End", "Shooting Star", "Good Luck", "Bad Hair Day", "Spill the Beans", "Let the Cat Out of the Bag", "Over the Moon", "Hit the Road", "Second Hand", "Firewall", "Wi-Fi", "Password", "Hangover", "Daylight Saving", "Feeling Blue", "Tongue Twister"
    ]
  };
})();
