// Demo shops for the JAYVA marketplace. The 32 catalogue products are assigned
// to these shops by category so the storefront feels like a real multi-seller
// marketplace. In Supabase mode the same shops are seeded in supabase/seed.sql.
export const demoShops = [
  {
    slug: 'techbazaar-pk', name: 'TechBazaar PK', ownerName: 'Ahmed Raza',
    email: 'seller@jayva.pk', phone: '0300-1234567', city: 'Lahore',
    category: 'electronics', rating: 4.8, reviews: 5210, followers: 18400,
    status: 'approved', verified: true, vacationMode: false,
    logo: '', banner: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=1600&q=80',
    description: 'Original electronics and mobile accessories with warranty support, dispatched from Lahore within 24 hours.',
    deliveryPolicy: 'Orders dispatch within 24 hours. Delivery in 2–4 working days across Pakistan.',
    returnsPolicy: '7-day easy returns on unused items in original packaging.',
    joined: '2024-03-12',
  },
  {
    slug: 'style-street', name: 'Style Street', ownerName: 'Mahnoor Fatima',
    email: 'hello@stylestreet.pk', phone: '0321-7654321', city: 'Karachi',
    category: 'fashion', rating: 4.7, reviews: 3980, followers: 12900,
    status: 'approved', verified: true, vacationMode: false,
    logo: '', banner: 'https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=1600&q=80',
    description: 'Everyday fashion, shoes and bags curated in Karachi — premium fabric, honest prices.',
    deliveryPolicy: 'Dispatch in 1–2 days, delivery in 2–5 working days.',
    returnsPolicy: 'Size exchange within 7 days; refund on damaged items.',
    joined: '2024-06-02',
  },
  {
    slug: 'ghar-decor', name: 'Ghar Decor', ownerName: 'Usman Khalid',
    email: 'sales@ghardecor.pk', phone: '0333-5550199', city: 'Islamabad',
    category: 'home-living', rating: 4.9, reviews: 1875, followers: 7600,
    status: 'approved', verified: true, vacationMode: false,
    logo: '', banner: 'https://images.unsplash.com/photo-1556228453-efd6c1ff04f6?auto=format&fit=crop&w=1600&q=80',
    description: 'Furniture, lighting and kitchen pieces that make a house feel like home.',
    deliveryPolicy: 'Careful packed delivery in 3–6 working days; large items by appointment.',
    returnsPolicy: '7-day returns; damaged-in-transit items replaced free.',
    joined: '2024-09-18',
  },
  {
    slug: 'glow-and-grace', name: 'Glow & Grace', ownerName: 'Ayesha Siddiqui',
    email: 'care@glowandgrace.pk', phone: '0345-8882211', city: 'Lahore',
    category: 'beauty', rating: 4.8, reviews: 6640, followers: 22100,
    status: 'approved', verified: true, vacationMode: false,
    logo: '', banner: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=1600&q=80',
    description: '100% original skincare, fragrance and grooming — sealed packs, fresh stock.',
    deliveryPolicy: 'Dispatch same day before 4pm; delivery in 2–4 working days.',
    returnsPolicy: 'Sealed items returnable within 7 days for hygiene safety.',
    joined: '2023-11-25',
  },
  {
    slug: 'fitpak-sports', name: 'FitPak Sports', ownerName: 'Bilal Hussain',
    email: 'team@fitpak.pk', phone: '0301-4447788', city: 'Faisalabad',
    category: 'sports', rating: 4.6, reviews: 2140, followers: 9800,
    status: 'approved', verified: true, vacationMode: false,
    logo: '', banner: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1600&q=80',
    description: 'Training, yoga and outdoor gear for every fitness level, tested by athletes.',
    deliveryPolicy: 'Dispatch in 24 hours; heavy equipment delivery in 3–5 days.',
    returnsPolicy: '7-day returns on unused equipment.',
    joined: '2024-01-30',
  },
  {
    slug: 'bazaar-junction', name: 'Bazaar Junction', ownerName: 'Hassan Javed',
    email: 'orders@bazaarjunction.pk', phone: '0312-9993344', city: 'Multan',
    category: 'toys-games', rating: 4.7, reviews: 3055, followers: 11200,
    status: 'approved', verified: true, vacationMode: false,
    logo: '', banner: 'https://images.unsplash.com/photo-1558060370-d644479cb6f7?auto=format&fit=crop&w=1600&q=80',
    description: 'Toys, games and automotive essentials for the whole family — fun and practical.',
    deliveryPolicy: 'Dispatch in 1–2 days; delivery in 2–5 working days.',
    returnsPolicy: '7-day easy returns, no questions on damaged items.',
    joined: '2024-04-14',
  },
];

export const CATEGORY_SHOP = {
  electronics: 'techbazaar-pk',
  'mobile-accessories': 'techbazaar-pk',
  fashion: 'style-street',
  'home-living': 'ghar-decor',
  beauty: 'glow-and-grace',
  sports: 'fitpak-sports',
  'toys-games': 'bazaar-junction',
  automotive: 'bazaar-junction',
};

export const shopBySlug = (slug) => demoShops.find((s) => s.slug === slug) || null;

/** Attach shopSlug/shopName to catalogue products that do not have one yet. */
export function withShop(product) {
  if (product.shopSlug) return product;
  const slug = CATEGORY_SHOP[product.category] || 'techbazaar-pk';
  const shop = shopBySlug(slug);
  return { ...product, shopSlug: slug, shopName: shop ? shop.name : 'JAYVA' };
}
