import fs from 'node:fs';
import path from 'node:path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

// Load .env.local if present (without overriding existing shell env vars)
function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf-8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(path.resolve('.env.local'));

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

if (!projectId || !clientEmail || !privateKey) {
  console.error(
    'Missing FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, or FIREBASE_PRIVATE_KEY in .env.local.'
  );
  process.exit(1);
}

if (projectId !== 'scanmenu-hackthon' || !clientEmail.includes('scanmenu-hackthon')) {
  console.error(
    `Refusing to seed: credentials do not match project "scanmenu-hackthon".\n` +
      `  FIREBASE_PROJECT_ID   = ${projectId}\n` +
      `  FIREBASE_CLIENT_EMAIL = ${clientEmail}\n\n` +
      `Generate a new service account private key in Firebase Console:\n` +
      `  scanmenu-hackthon -> Project Settings -> Service accounts -> Generate new private key\n` +
      `Then update FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY in .env.local and re-run.`
  );
  process.exit(1);
}

initializeApp({
  credential: cert({
    projectId,
    clientEmail,
    privateKey,
  }),
});

const db = getFirestore();

function getTodayIST() {
  const istTime = new Date(Date.now() + 330 * 60000);
  return istTime.toISOString().split('T')[0];
}

function minsAgo(m) {
  return Timestamp.fromDate(new Date(Date.now() - m * 60000));
}

async function resolveOwnerUid() {
  if (process.env.SEED_OWNER_UID) {
    return process.env.SEED_OWNER_UID.trim();
  }

  const email = process.env.SEED_OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_OWNER_PASSWORD?.trim();

  if (email) {
    const { getAuth } = await import('firebase-admin/auth');
    const auth = getAuth();
    try {
      const existing = await auth.getUserByEmail(email);
      console.log(`Using existing Auth user ${email} (${existing.uid})`);
      return existing.uid;
    } catch {
      if (!password) {
        console.error(`Auth user ${email} does not exist. Provide SEED_OWNER_PASSWORD to create it.`);
        process.exit(1);
      }
      const created = await auth.createUser({
        email,
        password,
        displayName: 'Spice Restaurant',
      });
      console.log(`Created Auth user ${email} (${created.uid})`);
      return created.uid;
    }
  }

  return 'spice-restaurant';
}

async function main() {
  const ownerId = await resolveOwnerUid();
  const restaurantId = ownerId;
  const todayStr = getTodayIST();

  console.log(`Seeding Firestore project "${projectId}" (restaurantId: ${restaurantId})...`);

  const restaurantRef = db.collection('restaurants').doc(restaurantId);

  // 1. Owner user document (if created/provided a real owner email or UID)
  if (process.env.SEED_OWNER_EMAIL || process.env.SEED_OWNER_UID) {
    await db.collection('users').doc(ownerId).set(
      {
        restaurantId,
        email: process.env.SEED_OWNER_EMAIL?.trim().toLowerCase() || '',
        displayName: 'Spice Restaurant',
        role: 'owner',
        createdAt: Timestamp.now(),
      },
      { merge: true }
    );
  }

  // 2. Restaurant document
  await restaurantRef.set(
    {
      name: 'Spice Restaurant',
      slug: 'spice-restaurant',
      logoUrl: '',
      coverImageUrl:
        'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=1200',
      coverImages: [
        'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=1200',
      ],
      description: 'Modern Indian dining with QR menus and real-time online ordering.',
      phone: '9876543210',
      streetArea: 'Road No. 12, Banjara Hills',
      town: 'Hyderabad',
      state: 'Telangana',
      address: 'Road No. 12, Banjara Hills, Hyderabad, Telangana',
      currency: '₹',
      googleReviewUrl: 'https://g.page/r/preview-spice-restaurant/review',
      rewards: {
        active: true,
        discountPercent: 10,
        discountLabel: '10% Off',
        dessertLabel: 'Free Gulab Jamun',
        dessertDescription: 'On your next visit',
      },
      plan: 'pro',
      ownerId,
      tax: {
        cgstEnabled: true,
        cgstPercent: 2.5,
        sgstEnabled: true,
        sgstPercent: 2.5,
      },
      settings: {
        ordering: {
          qr: true,
          delivery: true,
        },
        ai: {
          autoOrder: false,
        },
        fees: {
          platformFee: 5,
          deliveryFee: 30,
        },
        delivery: {
          radius: 8,
          minimumOrder: 150,
          zones: ['Banjara Hills', 'Jubilee Hills', 'Madhapur'],
          estimatedDeliveryTime: '25-35 mins',
          places: [
            { place: 'Banjara Hills', fee: 20 },
            { place: 'Jubilee Hills', fee: 30 },
            { place: 'Madhapur', fee: 40 },
          ],
        },
      },
      createdAt: Timestamp.now(),
    },
    { merge: true }
  );

  // 3. Categories
  const categories = [
    { id: 'cat-starters', name: 'Starters', order: 0, isActive: true },
    { id: 'cat-mains', name: 'Main Course', order: 1, isActive: true },
    { id: 'cat-biryani', name: 'Biryani & Rice', order: 2, isActive: true },
    { id: 'cat-breads', name: 'Indian Breads', order: 3, isActive: true },
    { id: 'cat-beverages', name: 'Beverages', order: 4, isActive: true },
    { id: 'cat-desserts', name: 'Desserts', order: 5, isActive: true },
  ];

  // 4. Menu items
  const items = [
    {
      id: 'spice-item-1',
      name: 'Paneer Tikka',
      description: 'Char-grilled cottage cheese cubes marinated in hung curd and aromatic spices.',
      price: 240,
      imageUrl: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&q=80&w=500',
      categoryId: 'cat-starters',
      isVeg: true,
      isAvailable: true,
      order: 0,
    },
    {
      id: 'spice-item-2',
      name: 'Chicken 65',
      description: 'Crispy South Indian spiced chicken tossed with curry leaves and green chillies.',
      price: 280,
      imageUrl: 'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?auto=format&fit=crop&q=80&w=500',
      categoryId: 'cat-starters',
      isVeg: false,
      isAvailable: true,
      order: 1,
    },
    {
      id: 'spice-item-3',
      name: 'Crispy Corn Pepper',
      description: 'Golden fried sweet corn kernels tossed with cracked black pepper and spring onions.',
      price: 180,
      imageUrl: '/demo-menu/crispy-corn-pepper.jpg',
      categoryId: 'cat-starters',
      isVeg: true,
      isAvailable: true,
      order: 2,
    },
    {
      id: 'spice-item-4',
      name: 'Butter Chicken',
      description: 'Tandoor-roasted chicken simmered in velvety tomato and fenugreek butter gravy.',
      price: 340,
      imageUrl: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&q=80&w=500',
      categoryId: 'cat-mains',
      isVeg: false,
      isAvailable: true,
      order: 3,
    },
    {
      id: 'spice-item-5',
      name: 'Paneer Butter Masala',
      description: 'Soft paneer simmered in rich cashew-tomato makhani sauce.',
      price: 270,
      imageUrl: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&q=80&w=500',
      categoryId: 'cat-mains',
      isVeg: true,
      isAvailable: true,
      order: 4,
    },
    {
      id: 'spice-item-6',
      name: 'Dal Tadka',
      description: 'Yellow lentils tempered with roasted cumin, garlic, and ghee.',
      price: 210,
      imageUrl: '/demo-menu/dal-tadka.jpg',
      categoryId: 'cat-mains',
      isVeg: true,
      isAvailable: true,
      order: 5,
    },
    {
      id: 'spice-item-7',
      name: 'Hyderabadi Chicken Dum Biryani',
      description: 'Slow-cooked saffron basmati rice layered with marinated spiced chicken and caramelized onions.',
      price: 320,
      imageUrl: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&q=80&w=500',
      categoryId: 'cat-biryani',
      isVeg: false,
      isAvailable: true,
      order: 6,
      isCombo: true,
      comboPrices: [
        { persons: 1, price: 320 },
        { persons: 2, price: 580 },
        { persons: 4, price: 1090 },
      ],
    },
    {
      id: 'spice-item-8',
      name: 'Veg Dum Biryani',
      description: 'Fragrant basmati rice cooked with garden vegetables, mint, and whole garam masala.',
      price: 250,
      imageUrl: '/demo-menu/veg-dum-biryani.jpg',
      categoryId: 'cat-biryani',
      isVeg: true,
      isAvailable: true,
      order: 7,
    },
    {
      id: 'spice-item-9',
      name: 'Garlic Butter Naan',
      description: 'Clay-oven flatbread topped with fresh roasted garlic and coriander butter.',
      price: 65,
      imageUrl: '/demo-menu/garlic-butter-naan.jpg',
      categoryId: 'cat-breads',
      isVeg: true,
      isAvailable: true,
      order: 8,
    },
    {
      id: 'spice-item-10',
      name: 'Tandoori Roti',
      description: 'Crisp whole wheat flatbread baked fresh in the tandoor.',
      price: 40,
      imageUrl: '/demo-menu/tandoori-roti.jpg',
      categoryId: 'cat-breads',
      isVeg: true,
      isAvailable: true,
      order: 9,
    },
    {
      id: 'spice-item-11',
      name: 'Mango Lassi',
      description: 'Chilled creamy yogurt blended with Alphonso mango pulp.',
      price: 110,
      imageUrl: '/demo-menu/mango-lassi.jpg',
      categoryId: 'cat-beverages',
      isVeg: true,
      isAvailable: true,
      order: 10,
    },
    {
      id: 'spice-item-12',
      name: 'Fresh Lime Mint Cooler',
      description: 'Sparkling lime soda muddled with fresh mint leaves.',
      price: 85,
      imageUrl: '/demo-menu/fresh-lime-mint-cooler.jpg',
      categoryId: 'cat-beverages',
      isVeg: true,
      isAvailable: true,
      order: 11,
    },
    {
      id: 'spice-item-13',
      name: 'Gulab Jamun (2 Pcs)',
      description: 'Warm khoya dumplings soaked in cardamom saffron syrup.',
      price: 90,
      imageUrl: '/demo-menu/gulab-jamun.jpg',
      categoryId: 'cat-desserts',
      isVeg: true,
      isAvailable: true,
      order: 12,
    },
    {
      id: 'spice-item-14',
      name: 'Double Ka Meetha',
      description: 'Traditional Hyderabadi saffron bread pudding topped with toasted pistachios.',
      price: 120,
      imageUrl: '/demo-menu/double-ka-meetha.jpg',
      categoryId: 'cat-desserts',
      isVeg: true,
      isAvailable: true,
      order: 13,
    },
  ];

  // 5. Tables
  const tables = [
    { id: 'spice-t-1', number: '1', status: 'available', currentOrderId: null, qrToken: 'sp01' },
    { id: 'spice-t-2', number: '2', status: 'occupied', currentOrderId: 'seed-order-2', qrToken: 'sp02' },
    { id: 'spice-t-3', number: '3', status: 'available', currentOrderId: null, qrToken: 'sp03' },
    { id: 'spice-t-4', number: '4', status: 'occupied', currentOrderId: 'seed-order-3', qrToken: 'sp04' },
    { id: 'spice-t-5', number: '5', status: 'available', currentOrderId: null, qrToken: 'sp05' },
    { id: 'spice-t-6', number: '6', status: 'available', currentOrderId: null, qrToken: 'sp06' },
    { id: 'spice-t-vip', number: 'VIP', status: 'available', currentOrderId: null, qrToken: 'spvp' },
  ];

  // 6. Sample orders
  const orders = [
    {
      id: 'seed-order-1',
      dailyOrderId: 1,
      orderDate: todayStr,
      customerId: 'guest-ananya',
      customerName: 'Ananya',
      tableId: 'spice-t-1',
      tableNumber: '1',
      items: [
        { itemId: 'spice-item-5', name: 'Paneer Butter Masala', price: 270, qty: 1, isVeg: true, categoryId: 'cat-mains', categoryName: 'Main Course' },
        { itemId: 'spice-item-9', name: 'Garlic Butter Naan', price: 65, qty: 2, isVeg: true, categoryId: 'cat-breads', categoryName: 'Indian Breads' },
        { itemId: 'spice-item-13', name: 'Gulab Jamun (2 Pcs)', price: 90, qty: 1, isVeg: true, categoryId: 'cat-desserts', categoryName: 'Desserts' },
      ],
      subtotal: 490,
      taxes: 24.5,
      totalAmount: 514.5,
      status: 'completed',
      note: 'Less oil',
      ratingSubmitted: true,
      orderType: 'dinein',
      orderSource: 'qr',
      timeline: {
        orderedAt: minsAgo(65),
        acceptedAt: minsAgo(63),
        preparingAt: minsAgo(60),
        readyAt: minsAgo(45),
        deliveredAt: minsAgo(40),
      },
      createdAt: minsAgo(65),
      updatedAt: minsAgo(40),
    },
    {
      id: 'seed-order-2',
      dailyOrderId: 2,
      orderDate: todayStr,
      customerId: 'guest-rohan',
      customerName: 'Rohan',
      tableId: 'spice-t-2',
      tableNumber: '2',
      items: [
        { itemId: 'spice-item-4', name: 'Butter Chicken', price: 340, qty: 1, isVeg: false, categoryId: 'cat-mains', categoryName: 'Main Course' },
        { itemId: 'spice-item-9', name: 'Garlic Butter Naan', price: 65, qty: 2, isVeg: true, categoryId: 'cat-breads', categoryName: 'Indian Breads' },
      ],
      subtotal: 470,
      taxes: 23.5,
      totalAmount: 493.5,
      status: 'preparing',
      note: 'Medium spice please',
      ratingSubmitted: false,
      orderType: 'dinein',
      orderSource: 'qr',
      timeline: {
        orderedAt: minsAgo(14),
        acceptedAt: minsAgo(12),
        preparingAt: minsAgo(10),
      },
      createdAt: minsAgo(14),
      updatedAt: minsAgo(10),
    },
    {
      id: 'seed-order-3',
      dailyOrderId: 3,
      orderDate: todayStr,
      customerId: 'guest-meera',
      customerName: 'Meera',
      tableId: 'spice-t-4',
      tableNumber: '4',
      items: [
        { itemId: 'spice-item-1', name: 'Paneer Tikka', price: 240, qty: 1, isVeg: true, categoryId: 'cat-starters', categoryName: 'Starters' },
        { itemId: 'spice-item-11', name: 'Mango Lassi', price: 110, qty: 2, isVeg: true, categoryId: 'cat-beverages', categoryName: 'Beverages' },
      ],
      subtotal: 460,
      taxes: 23,
      totalAmount: 483,
      status: 'pending',
      note: '',
      ratingSubmitted: false,
      orderType: 'dinein',
      orderSource: 'qr',
      timeline: {
        orderedAt: minsAgo(3),
      },
      createdAt: minsAgo(3),
      updatedAt: minsAgo(3),
    },
  ];

  // 7. Sample rating
  const ratings = [
    {
      id: 'seed-rat-1',
      orderId: 'seed-order-1',
      customerName: 'Ananya',
      tableNumber: '1',
      stars: 5,
      comment: 'Paneer Butter Masala and Garlic Naan were super fresh and flavorful!',
      rewardClaimed: 'dessert',
      verified: true,
      createdAt: minsAgo(32),
    },
  ];

  // 8. Sample coupons
  const coupons = [
    { code: 'spice10', discountType: 'percentage', discountValue: 10, minOrderAmount: 200, maxDiscountAmount: 100, isActive: true },
    { code: 'welcome50', discountType: 'flat', discountValue: 50, minOrderAmount: 250, isActive: true },
  ];

  const batch = db.batch();

  for (const cat of categories) {
    const { id, ...data } = cat;
    batch.set(restaurantRef.collection('categories').doc(id), data, { merge: true });
  }

  for (const item of items) {
    const { id, ...data } = item;
    batch.set(restaurantRef.collection('items').doc(id), { ...data, createdAt: minsAgo(1440) }, { merge: true });
  }

  for (const table of tables) {
    const { id, ...data } = table;
    batch.set(restaurantRef.collection('tables').doc(id), data, { merge: true });
  }

  for (const order of orders) {
    const { id, ...data } = order;
    batch.set(restaurantRef.collection('orders').doc(id), data, { merge: true });
  }

  for (const rating of ratings) {
    const { id, ...data } = rating;
    batch.set(restaurantRef.collection('ratings').doc(id), data, { merge: true });
  }

  for (const coupon of coupons) {
    batch.set(restaurantRef.collection('coupons').doc(coupon.code), coupon, { merge: true });
  }

  batch.set(restaurantRef.collection('dailyCounters').doc(todayStr), { count: orders.length }, { merge: true });

  await batch.commit();

  console.log('Seed completed successfully:');
  console.log(`  - Restaurant: restaurants/${restaurantId} (slug: spice-restaurant)`);
  console.log(`  - Categories: ${categories.length}`);
  console.log(`  - Menu items: ${items.length}`);
  console.log(`  - Tables:     ${tables.length}`);
  console.log(`  - Orders:     ${orders.length}`);
  console.log(`  - Ratings:    ${ratings.length}`);
  console.log(`  - Coupons:    ${coupons.length}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
