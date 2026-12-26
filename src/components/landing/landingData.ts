export const LANDING_PHOTOS = {
  diningRoom:
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=1200',
  waitingTable:
    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&q=80&w=1200',
  cafeService:
    'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&q=80&w=1000',
  platedDining:
    'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&q=80&w=1000',
  bistroInterior:
    'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&q=80&w=1000',
  restaurantStaff:
    'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&q=80&w=1000',
  paneerTikka:
    'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&q=80&w=800',
  chicken65:
    'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?auto=format&fit=crop&q=80&w=800',
  butterChicken:
    'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&q=80&w=800',
  paneerButterMasala:
    'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&q=80&w=800',
  chickenBiryani:
    'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&q=80&w=800',
} as const;

export const LIVE_MENU_PATH = '/spice-restaurant?table=1';
export const LIVE_DASHBOARD_PATH = '/admin/dashboard';
export const LOGIN_PATH = '/login';
export const CONTACT_EMAIL = 'cjvkumarraja@gmail.com';

export const NAV_LINKS = [
  { label: 'Problems', href: '#problems' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Features', href: '#features' },
  { label: 'Compare', href: '#compare' },
  { label: 'AI Assistant', href: '#ai-assistant' },
  { label: 'WhatsApp', href: '#whatsapp-ordering' },
  { label: 'Demo', href: '#demo' },
  { label: 'Contact', href: '#contact' },
] as const;

export interface AiLogoIconProps {
  className?: string;
}

export const AI_LOGO_PATH =
  'M22 64a28 26 0 0 1 56 0zM22 69h56a3.5 3.5 0 0 1 0 7H47L31 85l4-9H22a3.5 3.5 0 0 1 0-7zM50 14q2 10 12 12q-10 2-12 12q-2-10-12-12q10-2 12-12z';

export interface PreviewMenuDish {
  id: string;
  name: string;
  category: string;
  price: number;
  isVeg: boolean;
  description: string;
  imageUrl?: string;
  comboLabel?: string;
}

export const SAMPLE_MENU_DISHES: PreviewMenuDish[] = [
  {
    id: 'spice-item-1',
    name: 'Paneer Tikka',
    category: 'Starters',
    price: 240,
    isVeg: true,
    description: 'Char-grilled cottage cheese cubes marinated in hung curd and aromatic spices.',
    imageUrl: LANDING_PHOTOS.paneerTikka,
  },
  {
    id: 'spice-item-7',
    name: 'Hyderabadi Chicken Dum Biryani',
    category: 'Biryani & Rice',
    price: 320,
    isVeg: false,
    description: 'Slow-cooked saffron basmati rice layered with marinated spiced chicken.',
    imageUrl: LANDING_PHOTOS.chickenBiryani,
    comboLabel: '1, 2 or 4 Pax',
  },
  {
    id: 'spice-item-4',
    name: 'Butter Chicken',
    category: 'Main Course',
    price: 340,
    isVeg: false,
    description: 'Tandoor-roasted chicken simmered in velvety tomato and fenugreek butter gravy.',
    imageUrl: LANDING_PHOTOS.butterChicken,
  },
  {
    id: 'spice-item-5',
    name: 'Paneer Butter Masala',
    category: 'Main Course',
    price: 270,
    isVeg: true,
    description: 'Soft paneer simmered in rich cashew-tomato makhani sauce.',
    imageUrl: LANDING_PHOTOS.paneerButterMasala,
  },
  {
    id: 'spice-item-9',
    name: 'Garlic Butter Naan',
    category: 'Indian Breads',
    price: 65,
    isVeg: true,
    description: 'Clay-oven flatbread topped with fresh roasted garlic and coriander butter.',
    imageUrl: '/demo-menu/garlic-butter-naan.jpg',
  },
  {
    id: 'spice-item-13',
    name: 'Gulab Jamun (2 Pcs)',
    category: 'Desserts',
    price: 90,
    isVeg: true,
    description: 'Warm khoya dumplings soaked in cardamom saffron syrup.',
    imageUrl: '/demo-menu/gulab-jamun.jpg',
  },
];

