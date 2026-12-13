/**
 * Built-in dictionary (DE/EN/Thai transcription) for the automatic category, by default category id.
 * Combined with the keywords stored on each category (user-editable), so existing installs get updates.
 */
export const DICTIONARY: Record<string, string[]> = {
  // 🏠 Unterkunft
  'c79011d2-8a30-4e4e-a01f-4bba19c409d7': [
    'hotel', 'hostel', 'airbnb', 'bungalow', 'resort', 'guesthouse', 'guest house', 'gasthaus', 'unterkunft', 'zimmer', 'room',
    'villa', 'homestay', 'übernachtung', 'booking', 'agoda', 'hotels.com', 'motel', 'lodge', 'cabin', 'hütte', 'apartment',
    'wohnung', 'ferienwohnung', 'camping', 'zelt', 'dorm', 'schlafsaal', 'pension', 'suite', 'check-in', 'kaution', 'deposit',
  ],
  // 🍜 Restaurants & Cafés
  '052ed0a6-5776-4b32-8046-e8875364ed9d': [
    'pad thai', 'pad kra pao', 'kra pao', 'krapow', 'massaman', 'green curry', 'red curry', 'tom yum', 'tom kha', 'khao soi',
    'khao pad', 'fried rice', 'mango sticky rice', 'sticky rice', 'som tam', 'larb', 'satay', 'noodle', 'nudeln', 'noodles',
    'nudelsuppe', 'suppe', 'soup', 'dim sum', 'sushi', 'ramen', 'pho', 'dinner', 'lunch', 'frühstück', 'breakfast',
    'abendessen', 'mittagessen', 'café', 'cafe', 'coffee', 'kaffee', 'cappuccino', 'latte', 'espresso', 'iced coffee',
    'eiskaffee', 'thai tea', 'cha yen', 'tee', 'tea', 'streetfood', 'street food', 'restaurant', 'essen', 'food', 'curry',
    'seafood', 'meeresfrüchte', 'fisch', 'fish', 'garnelen', 'shrimp', 'prawn', 'chicken', 'hähnchen', 'huhn', 'pork', 'pizza', 'burger', 'pasta', 'smoothie', 'shake', 'saft', 'juice', 'kokosnuss', 'coconut', 'brunch',
    'bakery', 'bäckerei', 'kuchen', 'cake', 'eis', 'ice cream', 'dessert', 'pancake', 'roti', 'bbq', 'grill', 'buffet',
    'mcdonalds', 'kfc', 'starbucks', 'amazon cafe', 'cafe amazon', 'foodcourt', 'food court', 'imbiss', 'snackbar', 'mahlzeit', 'meal',
  ],
  // 🛒 Lebensmittel & Supermarkt
  '5be7a01d-b4c5-46ee-b71c-75ba099e7c8d': [
    '7-eleven', '7eleven', '7/11', 'seven eleven', 'family mart', 'familymart', 'lotus', 'lotuss', 'big c', 'tops', 'makro',
    'villa market', 'foodland', 'supermarkt', 'supermarket', 'minimarket', 'minimarkt', 'convenience', 'kiosk', 'wasser',
    'water', 'snacks', 'snack', 'chips', 'kekse', 'cookies', 'schokolade', 'chocolate', 'obst', 'fruit', 'früchte', 'mango',
    'banane', 'banana', 'ananas', 'pineapple', 'wassermelone', 'watermelon', 'lebensmittel', 'groceries', 'einkauf', 'brot',
    'bread', 'milch', 'milk', 'joghurt', 'yogurt', 'käse', 'cheese', 'nüsse', 'nuts', 'müsli', 'cola', 'sprite', 'limo', 'soda',
    'red bull', 'eistee', 'toast', 'sandwich',
  ],
  // 🍹 Getränke & Nightlife
  '40bb4132-9949-40fb-b371-3f0c04ae263d': [
    'bier', 'beer', 'chang', 'leo', 'singha', 'heineken', 'tiger', 'cocktail', 'bar', 'club', 'drinks', 'drink', 'wein',
    'wine', 'mojito', 'margarita', 'pina colada', 'bucket', 'party', 'shot', 'shots', 'rum', 'whisky', 'whiskey', 'gin',
    'vodka', 'sangsom', 'hong thong', 'samui beach party', 'full moon', 'fullmoon', 'half moon', 'disco', 'rooftop', 'pub',
    'happy hour', 'nightlife', 'kneipe', 'longdrink', 'aperol', 'spritz', 'sekt', 'prosecco',
  ],
  // ⛴️ Fernverkehr
  'ccb18a58-cf65-4a43-954f-2eaab481c56e': [
    'flug', 'flight', 'fähre', 'ferry', 'nachtzug', 'night train', 'zug', 'train', 'bahn', 'srt', 'bus', 'nachtbus',
    'night bus', 'speedboat', 'speed boat', 'katamaran', 'catamaran', 'lomprayah', 'seatran', 'airline', 'airasia',
    'thai airways', 'bangkok airways', 'nok air', 'thai lion', 'vietjet', 'lufthansa', 'emirates', 'qatar', 'minivan', 'van',
    'transfer', 'shuttle', 'gepäck', 'baggage', 'luggage', 'koffer', 'boarding', 'flughafen', 'airport', '12go', 'busticket',
    'zugticket', 'fährticket', 'joint ticket',
  ],
  // 🛺 Lokaler Transport
  'd85f4c30-74c1-4e04-81ca-b339f2f6d5ce': [
    'grab', 'bolt', 'indrive', 'uber', 'lineman', 'tuk-tuk', 'tuktuk', 'tuk tuk', 'taxi', 'songthaew', 'songtaew',
    'red truck', 'bts', 'mrt', 'skytrain', 'metro', 'u-bahn', 'airport rail link', 'rabbit card', 'longtail',
    'long tail', 'longtail boat', 'boot', 'boat', 'river boat', 'chao phraya', 'motorbike taxi', 'mototaxi', 'motorradtaxi',
    'rikscha', 'rickshaw', 'stadtbus', 'city bus', 'fahrt', 'ride', 'parken', 'parking', 'maut', 'toll',
  ],
  // 🛵 Mietfahrzeuge & Sprit
  '4f42ceba-e06e-4f3e-ae0d-fd00f27c641e': [
    'vespa', 'roller', 'scooter', 'moped', 'motorbike', 'motorrad', 'bike rental', 'scooter rental', 'fahrrad', 'bicycle',
    'e-bike', 'benzin', 'tankstelle', 'tanken', 'petrol', 'gas station', 'gasoline', 'fuel', 'sprit', 'diesel', 'ptt',
    'shell', 'bangchak', 'esso', 'mietwagen', 'rental', 'car rental', 'leihwagen', 'helm', 'helmet', 'reifen', 'werkstatt',
    'reparatur', 'repair',
  ],
  // 🤿 Aktivitäten & Touren
  '11f7f448-1f35-4dd6-b65f-616744da63f7': [
    'tour', 'tagestour', 'day trip', 'island hopping', 'inselhopping', 'schnorcheln', 'snorkel', 'snorkeling', 'tauchen',
    'diving', 'dive', 'padi', 'kochkurs', 'cooking class', 'ausflug', 'excursion', 'kajak', 'kayak', 'sup', 'paddle',
    'surfen', 'surf', 'trekking', 'wandern', 'hike', 'hiking', 'muay thai', 'boxing', 'yoga', 'meditation', 'elefant',
    'elephant', 'sanctuary', 'zipline', 'zip line', 'rafting', 'klettern', 'climbing', 'bootstour', 'boat trip', 'sunset cruise',
    'angeln', 'fishing', 'show', 'cabaret', 'kino', 'cinema', 'bowling', 'golf', 'kurs', 'class', 'workshop', 'guide',
  ],
  // 🎟️ Eintritte
  'ec5bb2ee-1cc6-4231-a96a-0c611b94d335': [
    'tempel', 'temple', 'wat', 'wat pho', 'wat arun', 'grand palace', 'doi suthep', 'nationalpark', 'national park',
    'park fee', 'museum', 'eintritt', 'eintrittskarte', 'ticket', 'entrance', 'entry', 'admission', 'palast', 'palace',
    'wasserfall', 'waterfall', 'aquarium', 'zoo', 'galerie', 'gallery', 'aussichtspunkt', 'viewpoint', 'markt eintritt',
    'sky bar', 'observation deck', 'mahanakhon',
  ],
  // 💆 Massage & Wellness
  'de1fdb91-4463-421a-a579-6ab6891e4452': [
    'massage', 'massagen', 'spa', 'thai massage', 'thaimassage', 'oil massage', 'ölmassage', 'aroma', 'fußmassage',
    'foot massage', 'head massage', 'kopfmassage', 'pediküre', 'pedicure', 'maniküre', 'manicure', 'nails', 'nägel',
    'friseur', 'hairdresser', 'barber', 'haarschnitt', 'haircut', 'sauna', 'wellness', 'facial', 'gesichtsbehandlung',
  ],
  // 💉 Gesundheit
  '4fff8ad2-706f-4ebf-a8cc-d5c283a00732': [
    'impfung', 'vaccination', 'tollwut', 'rabies', 'dengue', 'japanische enzephalitis', 'apotheke', 'pharmacy', 'boots pharmacy',
    'arzt', 'doctor', 'zahnarzt', 'dentist', 'medikament', 'medizin', 'medicine', 'tabletten', 'pills', 'ibuprofen',
    'paracetamol', 'pflaster', 'plaster', 'mosquito', 'mückenspray', 'mückenschutz', 'repellent', 'autan', 'nobite',
    'klinik', 'clinic', 'hospital', 'krankenhaus', 'bangkok hospital', 'bumrungrad', 'covid', 'malaria', 'antibiotika',
    'kohletabletten', 'elektrolyte', 
  ],
  // 🛡️ Versicherung
  '398f1354-0102-416f-81aa-1bd87d310683': [
    'reiseversicherung', 'auslandskranken', 'auslandskrankenversicherung', 'versicherung', 'insurance', 'travel insurance',
    'rücktritt', 'reiserücktritt', 'gepäckversicherung', 'safetywing', 'hanse merkur', 'hansemerkur', 'ergo', 'allianz', 'adac',
  ],
  // 🛂 Visa & Gebühren
  '413dff0a-1bb6-430d-acb2-76baef9fa493': [
    'visum', 'visa', 'visa on arrival', 'einreise', 'immigration', 'tdac', 'arrival card', 'visaverlängerung', 'extension',
    'reisepass', 'passport', 'passbild', 'touristensteuer', 'tourist tax', 'ausreise',
  ],
  // 📶 SIM & Internet
  'c9682f75-35c0-4b55-b7ef-21793e35f5ca': [
    'sim', 'simkarte', 'sim card', 'esim', 'e-sim', 'ais', 'true', 'truemove', 'dtac', 'datenvolumen', 'aufladen',
    'top up', 'topup', 'internet', 'wifi', 'wlan', 'airalo', 'holafly', 'nomad', 'roaming', 'vpn',
  ],
  // 🛍️ Shopping & Souvenirs
  '461a6c42-3c06-440b-beab-bbc1a4fc5f09': [
    'markt', 'market', 'night market', 'nachtmarkt', 'walking street', 'chatuchak', 'weekend market', 'mall', 'central',
    'terminal 21', 'siam paragon', 'mbk', 'icon siam', 'iconsiam', 'kleidung', 'clothes', 'souvenir', 'souvenirs',
    'geschenk', 'gift', 'shirt', 't-shirt', 'hose', 'pants', 'elefantenhose', 'kleid', 'dress', 'schuhe', 'shoes',
    'flip flops', 'flipflops', 'sandalen', 'sonnenbrille', 'sunglasses', 'tasche', 'rucksack', 'backpack', 'schmuck',
    'jewelry', 'postkarte', 'postcard', 'briefmarke', 'shopping', 'uniqlo', 'tailor', 'schneider', 'adapter', 'powerbank',
    'ladekabel', 'kabel', 'charger', 'buch', 'book',
  ],
  // 🧴 Drogerie & Hygiene
  'f601ee56-a7bb-422d-b103-e333f19e3c92': [
    'sonnencreme', 'sunscreen', 'sun cream', 'after sun', 'aloe vera', 'shampoo', 'conditioner', 'spülung', 'zahnpasta',
    'toothpaste', 'zahnbürste', 'toothbrush', 'drogerie', 'watsons', 'boots', 'deo', 'deodorant', 'duschgel', 'shower gel',
    'seife', 'soap', 'rasierer', 'razor', 'tampons', 'binden', 'kondome', 'condoms', 'taschentücher', 'tissues',
    'feuchttücher', 'wet wipes', 'creme', 'lotion', 'kontaktlinsen', 'lens',
  ],
  // 🧺 Wäscherei
  '76513f9d-5715-44d7-82ea-e33f0e410387': ['laundry', 'wäsche', 'wäscherei', 'waschen', 'waschsalon', 'laundromat', 'dry cleaning', 'reinigung', 'bügeln', 'ironing'],
  // 🙏 Trinkgeld
  'e880e917-a9c3-4d54-848d-5c0a9cbe1ff4': ['tip', 'tips', 'trinkgeld', 'gratuity', 'service charge', 'spende', 'donation', 'tempelspende'],
  // 🏧 Bank- & Automatengebühren
  '13b95c93-a0f2-4652-92e0-ae0dc239ff07': ['atm', 'geldautomat', 'automat', 'automatengebühr', 'gebühr', 'fee', 'atm fee', 'bankgebühr', 'abhebung', 'withdrawal', 'wechselstube', 'exchange', 'superrich', 'auslandseinsatz'],
};

/** Number of built-in terms (for tests / info). */
export function dictionarySize(): number {
  return new Set(Object.values(DICTIONARY).flat()).size;
}
