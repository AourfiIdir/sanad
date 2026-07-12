// seed.mjs — run with: node seed.mjs
const SUPABASE_URL = "https://egznzxtscoxagzgfkary.supabase.co";
const SERVICE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVnem56eHRzY294YWd6Z2ZrYXJ5Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MzU3Mjc5MCwiZXhwIjoyMDg5MTQ4NzkwfQ.rZyrZ8_YnzQLMHSTKqxWXiJ2vD4TKtBiWLKVAdWiCzM";

const headers = {
  "Content-Type": "application/json",
  "apikey": SERVICE_KEY,
  "Authorization": `Bearer ${SERVICE_KEY}`,
  "Prefer": "return=representation"
};

async function insert(table, rows) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
    method: "POST",
    headers,
    body: JSON.stringify(rows)
  });
  const data = await res.json();
  if (!res.ok) {
    console.error(`❌ ${table}:`, JSON.stringify(data, null, 2));
    process.exit(1);
  }
  console.log(`✅ ${table}: inserted ${data.length} rows`);
  return data;
}

async function seed() {

  // 1. USERS
  const users = await insert("users", [
    { name: "Amira Benali",    phone: "0551234567", city: "Alger",       role: "user",  user_type: "patient"  },
    { name: "Yacine Meziani",  phone: "0662345678", city: "Oran",        role: "user",  user_type: "voyageur" },
    { name: "Fatima Zouaoui",  phone: "0773456789", city: "Constantine", role: "user",  user_type: "patient"  },
    { name: "Karim Hadj",      phone: "0554567890", city: "Blida",       role: "user",  user_type: "voyageur" },
    { name: "Nadia Cherif",    phone: "0665678901", city: "Sétif",       role: "user",  user_type: "patient"  },
    { name: "Omar Belhocine",  phone: "0776789012", city: "Annaba",      role: "user",  user_type: "voyageur" },
    { name: "Sara Khelifi",    phone: "0557890123", city: "Tizi Ouzou",  role: "user",  user_type: "patient"  },
    { name: "Mehdi Aouadi",    phone: "0668901234", city: "Batna",       role: "user",  user_type: "voyageur" },
    { name: "Lynda Mansouri",  phone: "0779012345", city: "Alger",       role: "admin", user_type: null       },
    { name: "Bilal Ouahmed",   phone: "0550123456", city: "Tlemcen",     role: "user",  user_type: "voyageur" },
  ]);

  // 2. PRODUCTS
  const products = await insert("products", [
    { name: "Insuline Lantus",       description: "Insuline basale pour diabétiques",          category: "Médicament", stock_estimate: 50  },
    { name: "Ventoline Inhalateur",  description: "Bronchodilatateur pour asthmatiques",       category: "Médicament", stock_estimate: 30  },
    { name: "Metformine 1000mg",     description: "Antidiabétique oral",                       category: "Médicament", stock_estimate: 100 },
    { name: "Fauteuil Roulant",      description: "Fauteuil roulant pliable léger",            category: "Équipement", stock_estimate: 5   },
    { name: "Glucomètre Accu-Chek",  description: "Appareil de mesure de glycémie",            category: "Équipement", stock_estimate: 20  },
    { name: "Doliprane 1000mg",      description: "Paracétamol 1g, analgésique/antipyrétique", category: "Médicament", stock_estimate: 200 },
    { name: "Déambulateur",          description: "Aide à la marche pour personnes âgées",     category: "Équipement", stock_estimate: 8   },
    { name: "Lait Infantile Guigoz", description: "Lait maternisé 1er âge",                   category: "Nutrition",  stock_estimate: 60  },
  ]);

  // 3. ANNOUNCEMENTS
  const announcements = await insert("announcements", [
    {
      user_id: users[1].id, product_id: products[0].id,
      type: "offer", quantity: 3, wilaya: "Alger", daira: "Sidi M'Hamed",
      travel_date: "2025-06-10", message: "Je voyage depuis Paris, je peux ramener de l'insuline Lantus."
    },
    {
      user_id: users[0].id, product_id: products[0].id,
      type: "need", quantity: 2, wilaya: "Alger", daira: "Bab El Oued",
      travel_date: null, message: "Besoin urgent d'insuline Lantus pour ma mère diabétique."
    },
    {
      user_id: users[3].id, product_id: products[1].id,
      type: "offer", quantity: 5, wilaya: "Oran", daira: "Bir El Djir",
      travel_date: "2025-06-15", message: "Je reviens de France avec des inhalateurs Ventoline."
    },
    {
      user_id: users[2].id, product_id: products[1].id,
      type: "need", quantity: 2, wilaya: "Constantine", daira: "El Khroub",
      travel_date: null, message: "Cherche Ventoline pour mon fils asthmatique."
    },
    {
      user_id: users[5].id, product_id: products[4].id,
      type: "offer", quantity: 2, wilaya: "Annaba", daira: "El Bouni",
      travel_date: "2025-06-20", message: "Glucomètre Accu-Chek disponible, voyage depuis Marseille."
    },
    {
      user_id: users[4].id, product_id: products[3].id,
      type: "need", quantity: 1, wilaya: "Sétif", daira: "Ain Oulmene",
      travel_date: null, message: "Besoin d'un fauteuil roulant pour mon père après opération."
    },
    {
      user_id: users[7].id, product_id: products[5].id,
      type: "offer", quantity: 10, wilaya: "Batna", daira: "Tazoult",
      travel_date: "2025-06-18", message: "Doliprane 1000mg en grande quantité disponible."
    },
    {
      user_id: users[6].id, product_id: products[7].id,
      type: "need", quantity: 4, wilaya: "Tizi Ouzou", daira: "Azazga",
      travel_date: null, message: "Lait Guigoz introuvable ici, besoin pour bébé de 2 mois."
    },
    {
      user_id: users[9].id, product_id: products[2].id,
      type: "offer", quantity: 6, wilaya: "Tlemcen", daira: "Remchi",
      travel_date: "2025-07-01", message: "Metformine 1000mg disponible, retour d'Espagne."
    },
    {
      user_id: users[8].id, product_id: products[6].id,
      type: "need", quantity: 1, wilaya: "Alger", daira: "Hydra",
      travel_date: null, message: "Déambulateur urgent pour personne âgée en rééducation."
    },
  ]);

  // 4. CONVERSATIONS
  const conversations = await insert("conversations", [
    { announcement_id: announcements[0].id, owner_id: users[1].id, client_id: users[0].id },
    { announcement_id: announcements[2].id, owner_id: users[3].id, client_id: users[2].id },
    { announcement_id: announcements[4].id, owner_id: users[5].id, client_id: users[4].id },
    { announcement_id: announcements[6].id, owner_id: users[7].id, client_id: users[6].id },
  ]);

  // 5. MESSAGES
  await insert("messages", [
    { conversation_id: conversations[0].id, sender_id: users[0].id, content: "Bonjour, est-ce que vous pouvez me ramener 2 boîtes d'Insuline Lantus ?" },
    { conversation_id: conversations[0].id, sender_id: users[1].id, content: "Oui bien sûr, je voyage le 10 juin. On peut se retrouver à Alger Centre ?" },
    { conversation_id: conversations[0].id, sender_id: users[0].id, content: "Parfait, merci infiniment !" },
    { conversation_id: conversations[1].id, sender_id: users[2].id, content: "Salam, j'ai besoin de 2 inhalateurs pour mon fils." },
    { conversation_id: conversations[1].id, sender_id: users[3].id, content: "Pas de problème, je peux vous en apporter depuis Oran." },
    { conversation_id: conversations[2].id, sender_id: users[4].id, content: "Bonjour, le glucomètre est-il toujours disponible ?" },
    { conversation_id: conversations[2].id, sender_id: users[5].id, content: "Oui, j'en ai 2 unités. Quel est votre wilaya ?" },
    { conversation_id: conversations[3].id, sender_id: users[6].id, content: "Bonjour, est-ce que vous pouvez livrer à Tizi Ouzou ?" },
    { conversation_id: conversations[3].id, sender_id: users[7].id, content: "Je peux envoyer par Yalidine si vous voulez." },
  ]);

  // 6. RESERVATIONS
  await insert("reservations", [
    { conversation_id: conversations[0].id, client_id: users[0].id, quantity: 2, status: "accepted",  confirmed_at: new Date().toISOString() },
    { conversation_id: conversations[1].id, client_id: users[2].id, quantity: 2, status: "pending",   confirmed_at: null },
    { conversation_id: conversations[2].id, client_id: users[4].id, quantity: 1, status: "completed", confirmed_at: new Date().toISOString() },
    { conversation_id: conversations[3].id, client_id: users[6].id, quantity: 3, status: "pending",   confirmed_at: null },
  ]);

  // 7. REVIEWS
  await insert("reviews", [
    { user_id: users[1].id, reviewer_id: users[0].id, rating: 5, comment: "Très sérieux, livraison rapide et soignée. Merci !" },
    { user_id: users[3].id, reviewer_id: users[2].id, rating: 4, comment: "Fiable et ponctuel, je recommande." },
    { user_id: users[5].id, reviewer_id: users[4].id, rating: 5, comment: "Excellent service, très généreux." },
    { user_id: users[0].id, reviewer_id: users[1].id, rating: 5, comment: "Patiente et reconnaissante, communication facile." },
    { user_id: users[7].id, reviewer_id: users[6].id, rating: 3, comment: "Correct mais réponse un peu lente." },
  ]);

  console.log("\n🎉 Seed complete! All tables populated.");
}

seed().catch(console.error);
