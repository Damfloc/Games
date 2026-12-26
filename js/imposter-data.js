/**
 * Imposter: the secrets (people, food, places, animals), by category, grouped by the hint
 * the imposter gets.
 * Rule for hints: short, and true of at least three answers in the category, so the hint
 * helps the imposter bluff without ever pointing at one answer.
 */
(function(global) {
  'use strict';

  const SECRETS = {
    "Superheroes & Villains": {
      "Works best at night": ["Batman", "Catwoman", "Daredevil"],
      "Comes from far away": ["Superman", "Thor", "Thanos", "Groot", "Supergirl"],
      "Not great at staying calm": ["Hulk", "Wolverine", "The Thing"],
      "Relies on clever gear": ["Iron Man", "Black Panther", "Ant-Man", "Hawkeye"],
      "Rarely serious": ["Spider-Man", "Deadpool", "The Joker", "Harley Quinn"],
      "Strong sense of duty": ["Wonder Woman", "Captain America", "Aquaman", "Black Widow"],
      "Wants to be in charge": ["Loki", "Magneto", "Lex Luthor"]
    },
    "Cartoons & Animation": {
      "Usually in a good mood": ["SpongeBob SquarePants", "Mickey Mouse", "Winnie the Pooh", "Dora the Explorer"],
      "Loves food": ["Homer Simpson", "Garfield", "Scooby-Doo", "Kung Fu Panda"],
      "Likes to be left alone": ["Shrek", "The Grinch", "Squidward", "Elsa"],
      "Goes on a big adventure": ["Buzz Lightyear", "Moana", "Aladdin", "Simba"],
      "Causes a lot of trouble": ["Bugs Bunny", "Bart Simpson", "Tom (Tom and Jerry)", "Stitch"],
      "Has a best friend": ["Woody", "Olaf", "Patrick Star", "Fred Flintstone"]
    },
    "Video Game Characters": {
      "Always on the move": ["Super Mario", "Sonic the Hedgehog", "Lara Croft", "Crash Bandicoot"],
      "Doesn't say much": ["Pikachu", "Link", "Pac-Man", "Kirby", "Yoshi"],
      "Usually causing problems": ["Bowser", "Wario", "Creeper (Minecraft)", "Donkey Kong"],
      "Good to have on your side": ["Luigi", "Princess Peach", "Toad", "Tails"]
    },
    "Pop Stars & Music": {
      "Famous from a young age": ["Michael Jackson", "Justin Bieber", "Britney Spears", "Miley Cyrus", "Stevie Wonder"],
      "Puts on a big show": ["Beyoncé", "Freddie Mercury", "Lady Gaga", "Elton John", "Bruno Mars"],
      "Sings about real life": ["Taylor Swift", "Adele", "Ed Sheeran", "Eminem"],
      "Inspired a lot of others": ["Elvis Presley", "Bob Marley", "John Lennon", "David Bowie"],
      "Known for more than music": ["Rihanna", "Snoop Dogg", "Jennifer Lopez", "Dolly Parton"],
      "Easy to recognize by voice": ["Billie Eilish", "Drake", "Ariana Grande", "Shakira"]
    },
    "Movie Stars": {
      "Lots of action movies": ["Tom Cruise", "Dwayne 'The Rock' Johnson", "Keanu Reeves", "Arnold Schwarzenegger", "Jackie Chan"],
      "Makes people laugh": ["Will Smith", "Jim Carrey", "Adam Sandler", "Kevin Hart", "Eddie Murphy"],
      "Takes on serious roles": ["Leonardo DiCaprio", "Morgan Freeman", "Meryl Streep", "Tom Hanks"],
      "Plays unusual characters": ["Johnny Depp", "Margot Robbie", "Robin Williams", "Jack Black"],
      "Started out young": ["Zendaya", "Emma Watson", "Daniel Radcliffe", "Tom Holland"]
    },
    "TV & Internet Stars": {
      "Has high standards": ["Gordon Ramsay", "Simon Cowell", "Martha Stewart", "Judge Judy"],
      "Likes surprising people": ["MrBeast", "Oprah Winfrey", "Ellen DeGeneres"],
      "You might learn something": ["Bob Ross", "Bill Nye", "David Attenborough", "Steve Irwin"],
      "Often in the news": ["Kim Kardashian", "Kylie Jenner", "Paris Hilton"],
      "Talks for a living": ["Jimmy Fallon", "Steve Harvey", "Ryan Seacrest", "Conan O'Brien"]
    },
    "Athletes & Sports": {
      "Won again and again": ["Lionel Messi", "Michael Jordan", "Tom Brady", "Roger Federer", "Michael Phelps"],
      "Never stops working": ["Cristiano Ronaldo", "Serena Williams", "Kobe Bryant", "Rafael Nadal"],
      "Very confident": ["Muhammad Ali", "Usain Bolt", "Zlatan Ibrahimović", "Conor McGregor"],
      "Talented from a young age": ["LeBron James", "Tiger Woods", "Simone Biles", "Pelé", "Wayne Gretzky"],
      "Makes it look easy": ["Stephen Curry", "Ronaldinho", "Tony Hawk"],
      "Scary to face": ["Mike Tyson", "Shaquille O'Neal", "The Undertaker"]
    },
    "Movie & TV Characters": {
      "Keeps secrets": ["James Bond (007)", "Walter White", "Severus Snape", "Sherlock Holmes"],
      "Gives good advice": ["Yoda", "Gandalf", "Albus Dumbledore", "Mary Poppins"],
      "Didn't ask for this": ["Harry Potter", "Frodo Baggins", "Katniss Everdeen", "Luke Skywalker"],
      "Does things their own way": ["Captain Jack Sparrow", "Wednesday Addams", "Indiana Jones", "Willy Wonka"],
      "Means well": ["Michael Scott", "Forrest Gump", "Mr. Bean", "Paddington Bear"],
      "Don't make them angry": ["Darth Vader", "Lord Voldemort", "The Terminator", "King Kong"]
    },
    "Historical Figures": {
      "Had a lot of power": ["Cleopatra", "Abraham Lincoln", "Queen Elizabeth II", "Julius Caesar", "Napoleon", "George Washington"],
      "Ahead of their time": ["Albert Einstein", "Leonardo da Vinci", "Galileo", "Isaac Newton", "Nikola Tesla"],
      "Very creative": ["William Shakespeare", "Mozart", "Vincent van Gogh", "Frida Kahlo", "Beethoven"],
      "Stood up for a cause": ["Mahatma Gandhi", "Martin Luther King Jr.", "Rosa Parks", "Nelson Mandela", "Joan of Arc"],
      "Went a long way": ["Neil Armstrong", "Christopher Columbus", "Amelia Earhart", "Marco Polo"]
    },
    "Legends & Fairy Tales": {
      "You won't see them arrive": ["Santa Claus", "The Tooth Fairy", "The Easter Bunny", "Dracula"],
      "Hard to visit": ["Bigfoot", "The Loch Ness Monster", "Rapunzel", "Medusa"],
      "Takes what isn't theirs": ["Robin Hood", "Goldilocks", "Jack (and the Beanstalk)"],
      "Life changed suddenly": ["Cinderella", "Pinocchio", "Snow White", "The Little Mermaid"],
      "Very powerful": ["Hercules", "Zeus", "King Arthur", "Merlin"]
    },
    "Food & Drinks": {
      "Great for a party": ["Pizza", "Nachos", "Birthday Cake", "Guacamole"],
      "Can get messy": ["Spaghetti", "Tacos", "Barbecue Ribs", "Hamburger"],
      "Goes with other things": ["Ketchup", "Rice", "Butter", "Cheese", "French Fries"],
      "Popular in the morning": ["Pancakes", "Coffee", "Cereal", "Bacon", "Orange Juice", "Croissant"],
      "Nice on a hot day": ["Ice Cream", "Lemonade", "Watermelon", "Smoothie"],
      "Nice on a cold day": ["Hot Chocolate", "Ramen", "Chicken Soup", "Chili"],
      "Not everyone likes it": ["Sushi", "Broccoli", "Olives", "Mushrooms", "Blue Cheese"],
      "Hard to stop at one": ["Chocolate", "Donuts", "Cookies", "Popcorn", "Potato Chips"]
    },
    "Places": {
      "Full of visitors": ["Paris", "New York City", "Rome", "Las Vegas", "Disneyland", "London"],
      "Has been there a long time": ["The Pyramids of Egypt", "The Colosseum", "The Great Wall of China", "Stonehenge", "Machu Picchu"],
      "Dress for the weather": ["Antarctica", "The Sahara Desert", "The North Pole", "Mount Everest", "The Amazon Rainforest"],
      "Good for relaxing": ["The Beach", "Hawaii", "A Swimming Pool", "A Spa"],
      "You may have to wait": ["The Airport", "A Hospital", "The Dentist", "The Bank"],
      "Try to be quiet": ["The Library", "A Museum", "The Movie Theater", "A Church"],
      "Can get loud": ["A Stadium", "School", "A Playground", "An Amusement Park", "A Bowling Alley"],
      "Most people never go": ["The Moon", "Area 51", "Atlantis", "The Bermuda Triangle"]
    },
    "Animals": {
      "Could live in your house": ["Dog", "Cat", "Hamster", "Goldfish", "Parrot"],
      "Better from a distance": ["Lion", "Tiger", "Shark", "Crocodile", "Grizzly Bear"],
      "Bigger than you": ["Elephant", "Giraffe", "Blue Whale", "Camel", "Gorilla", "Rhinoceros"],
      "In no hurry": ["Sloth", "Turtle", "Snail", "Koala", "Panda"],
      "Hard to catch": ["Cheetah", "Rabbit", "Squirrel", "Fox", "Kangaroo"],
      "Likes the water": ["Penguin", "Dolphin", "Frog", "Otter", "Duck"],
      "Makes some people nervous": ["Spider", "Snake", "Bat", "Rat", "Scorpion"],
      "Found on a farm": ["Cow", "Horse", "Chicken", "Sheep", "Pig"],
      "Easy to recognize": ["Zebra", "Peacock", "Flamingo", "Skunk"]
    }
  };

  // What to call the secret in the game's wording; every other category is a "person"
  const KINDS = { "Food & Drinks": "food or drink", "Places": "place", "Animals": "animal" };

  const list = [];
  Object.keys(SECRETS).forEach(category => {
    Object.keys(SECRETS[category]).forEach(hint => {
      SECRETS[category][hint].forEach(name => list.push({ name, category, kind: KINDS[category] || "person", clueVague: hint }));
    });
  });
  global.IMPOSTER_SECRETS = list;
})(typeof window !== 'undefined' ? window : this);
