// Demo catalog — mirrors supabase/seed.sql. Used when Supabase env vars are not set.
const categories = [
 {
  "slug": "electronics",
  "name": "Electronics",
  "tagline": "Headphones, wearables and smart gadgets",
  "image": "https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=900&q=80"
 },
 {
  "slug": "fashion",
  "name": "Fashion",
  "tagline": "Everyday style, shoes and bags",
  "image": "https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=900&q=80"
 },
 {
  "slug": "home-living",
  "name": "Home & Living",
  "tagline": "Furniture, lighting and kitchen",
  "image": "https://images.unsplash.com/photo-1556228453-efd6c1ff04f6?auto=format&fit=crop&w=900&q=80"
 },
 {
  "slug": "beauty",
  "name": "Beauty & Personal Care",
  "tagline": "Skincare, fragrance and grooming",
  "image": "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=900&q=80"
 },
 {
  "slug": "sports",
  "name": "Sports & Fitness",
  "tagline": "Training, yoga and outdoor gear",
  "image": "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=80"
 },
 {
  "slug": "mobile-accessories",
  "name": "Mobile Accessories",
  "tagline": "Cases, audio and charging",
  "image": "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=80"
 },
 {
  "slug": "toys-games",
  "name": "Toys & Games",
  "tagline": "Play, puzzles and learning",
  "image": "https://images.unsplash.com/photo-1558060370-d644479cb6f7?auto=format&fit=crop&w=900&q=80"
 },
 {
  "slug": "automotive",
  "name": "Automotive",
  "tagline": "Car care and driving essentials",
  "image": "https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=900&q=80"
 },
  {
    "slug": "other",
    "name": "Other",
    "tagline": "Everything else",
    "image": "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=900&q=80"
  }
];

const products = [
 {
  "id": 1,
  "slug": "aurora-wireless-noise-cancelling-headphones",
  "name": "Aurora Wireless Noise-Cancelling Headphones",
  "brand": "SoundCore",
  "category": "electronics",
  "price": 12499,
  "oldPrice": 16999,
  "rating": 4.8,
  "reviews": 1243,
  "stock": 18,
  "image": "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": true,
  "deal": true,
  "description": "Aurora Wireless Noise-Cancelling Headphones by SoundCore \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "SoundCore",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1001"
  }
 },
 {
  "id": 2,
  "slug": "pulse-smartwatch-series-5-with-amoled-display",
  "name": "Pulse Smartwatch Series 5 with AMOLED Display",
  "brand": "PulseFit",
  "category": "electronics",
  "price": 8999,
  "oldPrice": 11999,
  "rating": 4.6,
  "reviews": 864,
  "stock": 25,
  "image": "https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": true,
  "deal": false,
  "description": "Pulse Smartwatch Series 5 with AMOLED Display by PulseFit \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "PulseFit",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1002"
  }
 },
 {
  "id": 3,
  "slug": "nebula-bluetooth-speaker-360-sound",
  "name": "Nebula Bluetooth Speaker 360 Sound",
  "brand": "Nebula",
  "category": "electronics",
  "price": 5499,
  "oldPrice": 7499,
  "rating": 4.7,
  "reviews": 512,
  "stock": 30,
  "image": "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": false,
  "trending": true,
  "deal": false,
  "description": "Nebula Bluetooth Speaker 360 Sound by Nebula \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "Nebula",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1003"
  }
 },
 {
  "id": 4,
  "slug": "visionpro-instant-camera-retro-edition",
  "name": "VisionPro Instant Camera Retro Edition",
  "brand": "VisionPro",
  "category": "electronics",
  "price": 18999,
  "oldPrice": 22999,
  "rating": 4.5,
  "reviews": 231,
  "stock": 9,
  "image": "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": false,
  "deal": false,
  "description": "VisionPro Instant Camera Retro Edition by VisionPro \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "VisionPro",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1004"
  }
 },
 {
  "id": 5,
  "slug": "velocity-runner-sneakers-crimson",
  "name": "Velocity Runner Sneakers Crimson",
  "brand": "Velocity",
  "category": "fashion",
  "price": 7499,
  "oldPrice": 9999,
  "rating": 4.7,
  "reviews": 1930,
  "stock": 22,
  "image": "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": true,
  "deal": true,
  "description": "Velocity Runner Sneakers Crimson by Velocity \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "Velocity",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1005"
  }
 },
 {
  "id": 6,
  "slug": "milano-leather-handbag-tan",
  "name": "Milano Leather Handbag Tan",
  "brand": "Milano",
  "category": "fashion",
  "price": 11299,
  "oldPrice": 14999,
  "rating": 4.8,
  "reviews": 642,
  "stock": 14,
  "image": "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": false,
  "deal": false,
  "description": "Milano Leather Handbag Tan by Milano \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "Milano",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1006"
  }
 },
 {
  "id": 7,
  "slug": "classic-aviator-sunglasses-gold-frame",
  "name": "Classic Aviator Sunglasses Gold Frame",
  "brand": "Rayline",
  "category": "fashion",
  "price": 3299,
  "oldPrice": 4599,
  "rating": 4.4,
  "reviews": 388,
  "stock": 40,
  "image": "https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": false,
  "trending": true,
  "deal": false,
  "description": "Classic Aviator Sunglasses Gold Frame by Rayline \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "Rayline",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1007"
  }
 },
 {
  "id": 8,
  "slug": "heritage-leather-jacket-vintage-brown",
  "name": "Heritage Leather Jacket Vintage Brown",
  "brand": "Heritage",
  "category": "fashion",
  "price": 15999,
  "oldPrice": 21999,
  "rating": 4.9,
  "reviews": 275,
  "stock": 7,
  "image": "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": false,
  "trending": false,
  "deal": true,
  "description": "Heritage Leather Jacket Vintage Brown by Heritage \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "Heritage",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1008"
  }
 },
 {
  "id": 9,
  "slug": "oslo-accent-chair-boucle-ivory",
  "name": "Oslo Accent Chair Boucle Ivory",
  "brand": "Nordhaus",
  "category": "home-living",
  "price": 28999,
  "oldPrice": 35999,
  "rating": 4.8,
  "reviews": 164,
  "stock": 6,
  "image": "https://images.unsplash.com/photo-1592078615290-033ee584e267?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1592078615290-033ee584e267?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1592078615290-033ee584e267?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1592078615290-033ee584e267?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": false,
  "deal": false,
  "description": "Oslo Accent Chair Boucle Ivory by Nordhaus \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "Nordhaus",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1009"
  }
 },
 {
  "id": 10,
  "slug": "lumen-brass-table-lamp-warm-glow",
  "name": "Lumen Brass Table Lamp Warm Glow",
  "brand": "Lumen",
  "category": "home-living",
  "price": 6799,
  "oldPrice": 8999,
  "rating": 4.6,
  "reviews": 429,
  "stock": 19,
  "image": "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": false,
  "trending": true,
  "deal": false,
  "description": "Lumen Brass Table Lamp Warm Glow by Lumen \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "Lumen",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1010"
  }
 },
 {
  "id": 11,
  "slug": "blendmax-pro-kitchen-blender-1200w",
  "name": "BlendMax Pro Kitchen Blender 1200W",
  "brand": "BlendMax",
  "category": "home-living",
  "price": 9499,
  "oldPrice": 12999,
  "rating": 4.7,
  "reviews": 918,
  "stock": 16,
  "image": "https://images.unsplash.com/photo-1570222094114-d054a817e56b?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1570222094114-d054a817e56b?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1570222094114-d054a817e56b?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1570222094114-d054a817e56b?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": true,
  "deal": true,
  "description": "BlendMax Pro Kitchen Blender 1200W by BlendMax \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "BlendMax",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1011"
  }
 },
 {
  "id": 12,
  "slug": "cloudsoft-cotton-bedding-set-king",
  "name": "CloudSoft Cotton Bedding Set King",
  "brand": "CloudSoft",
  "category": "home-living",
  "price": 5999,
  "oldPrice": 7999,
  "rating": 4.5,
  "reviews": 733,
  "stock": 28,
  "image": "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": false,
  "trending": false,
  "deal": false,
  "description": "CloudSoft Cotton Bedding Set King by CloudSoft \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "CloudSoft",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1012"
  }
 },
 {
  "id": 13,
  "slug": "essence-no-9-eau-de-parfum-100ml",
  "name": "Essence No.9 Eau de Parfum 100ml",
  "brand": "Essence",
  "category": "beauty",
  "price": 8499,
  "oldPrice": 10999,
  "rating": 4.8,
  "reviews": 1105,
  "stock": 21,
  "image": "https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": true,
  "deal": false,
  "description": "Essence No.9 Eau de Parfum 100ml by Essence \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "Essence",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1013"
  }
 },
 {
  "id": 14,
  "slug": "glowlab-vitamin-c-serum-30ml",
  "name": "GlowLab Vitamin C Serum 30ml",
  "brand": "GlowLab",
  "category": "beauty",
  "price": 2899,
  "oldPrice": 3899,
  "rating": 4.6,
  "reviews": 2214,
  "stock": 45,
  "image": "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": true,
  "deal": true,
  "description": "GlowLab Vitamin C Serum 30ml by GlowLab \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "GlowLab",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1014"
  }
 },
 {
  "id": 15,
  "slug": "velvet-matte-lipstick-rosewood",
  "name": "Velvet Matte Lipstick Rosewood",
  "brand": "Velvetine",
  "category": "beauty",
  "price": 1499,
  "oldPrice": 1999,
  "rating": 4.4,
  "reviews": 967,
  "stock": 60,
  "image": "https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": false,
  "trending": true,
  "deal": false,
  "description": "Velvet Matte Lipstick Rosewood by Velvetine \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "Velvetine",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1015"
  }
 },
 {
  "id": 16,
  "slug": "salondry-ionic-hair-dryer-pro",
  "name": "SalonDry Ionic Hair Dryer Pro",
  "brand": "SalonDry",
  "category": "beauty",
  "price": 4999,
  "oldPrice": 6999,
  "rating": 4.5,
  "reviews": 354,
  "stock": 0,
  "image": "https://images.unsplash.com/photo-1522338242992-e1a54906a8da?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1522338242992-e1a54906a8da?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1522338242992-e1a54906a8da?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1522338242992-e1a54906a8da?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": false,
  "trending": false,
  "deal": false,
  "description": "SalonDry Ionic Hair Dryer Pro by SalonDry \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "SalonDry",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1016"
  }
 },
 {
  "id": 17,
  "slug": "flexcore-adjustable-dumbbell-set-20kg",
  "name": "FlexCore Adjustable Dumbbell Set 20kg",
  "brand": "FlexCore",
  "category": "sports",
  "price": 13999,
  "oldPrice": 17999,
  "rating": 4.7,
  "reviews": 486,
  "stock": 11,
  "image": "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": false,
  "deal": false,
  "description": "FlexCore Adjustable Dumbbell Set 20kg by FlexCore \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "FlexCore",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1017"
  }
 },
 {
  "id": 18,
  "slug": "zenflow-non-slip-yoga-mat-6mm",
  "name": "ZenFlow Non-Slip Yoga Mat 6mm",
  "brand": "ZenFlow",
  "category": "sports",
  "price": 2499,
  "oldPrice": 3499,
  "rating": 4.6,
  "reviews": 1320,
  "stock": 38,
  "image": "https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": true,
  "deal": false,
  "description": "ZenFlow Non-Slip Yoga Mat 6mm by ZenFlow \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "ZenFlow",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1018"
  }
 },
 {
  "id": 19,
  "slug": "trailblaze-mountain-bike-27-5-inch",
  "name": "TrailBlaze Mountain Bike 27.5 inch",
  "brand": "TrailBlaze",
  "category": "sports",
  "price": 64999,
  "oldPrice": 79999,
  "rating": 4.8,
  "reviews": 143,
  "stock": 4,
  "image": "https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": false,
  "trending": false,
  "deal": true,
  "description": "TrailBlaze Mountain Bike 27.5 inch by TrailBlaze \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "TrailBlaze",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1019"
  }
 },
 {
  "id": 20,
  "slug": "prostrike-football-official-size-5",
  "name": "ProStrike Football Official Size 5",
  "brand": "ProStrike",
  "category": "sports",
  "price": 2199,
  "oldPrice": 2999,
  "rating": 4.5,
  "reviews": 689,
  "stock": 52,
  "image": "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": false,
  "trending": true,
  "deal": false,
  "description": "ProStrike Football Official Size 5 by ProStrike \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "ProStrike",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1020"
  }
 },
 {
  "id": 21,
  "slug": "echopods-true-wireless-earbuds",
  "name": "EchoPods True Wireless Earbuds",
  "brand": "EchoPods",
  "category": "mobile-accessories",
  "price": 4299,
  "oldPrice": 5999,
  "rating": 4.6,
  "reviews": 3102,
  "stock": 48,
  "image": "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": true,
  "deal": true,
  "description": "EchoPods True Wireless Earbuds by EchoPods \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "EchoPods",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1021"
  }
 },
 {
  "id": 22,
  "slug": "shieldcase-magsafe-phone-cover-clear",
  "name": "ShieldCase MagSafe Phone Cover Clear",
  "brand": "ShieldCase",
  "category": "mobile-accessories",
  "price": 1299,
  "oldPrice": 1899,
  "rating": 4.4,
  "reviews": 1756,
  "stock": 80,
  "image": "https://images.unsplash.com/photo-1601593346740-925612772716?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1601593346740-925612772716?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1601593346740-925612772716?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1601593346740-925612772716?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": false,
  "trending": true,
  "deal": false,
  "description": "ShieldCase MagSafe Phone Cover Clear by ShieldCase \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "ShieldCase",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1022"
  }
 },
 {
  "id": 23,
  "slug": "voltcharge-65w-fast-charger-gan",
  "name": "VoltCharge 65W Fast Charger GaN",
  "brand": "VoltCharge",
  "category": "mobile-accessories",
  "price": 3499,
  "oldPrice": 4799,
  "rating": 4.7,
  "reviews": 940,
  "stock": 35,
  "image": "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": false,
  "deal": false,
  "description": "VoltCharge 65W Fast Charger GaN by VoltCharge \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "VoltCharge",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1023"
  }
 },
 {
  "id": 24,
  "slug": "urbanpack-anti-theft-laptop-backpack",
  "name": "UrbanPack Anti-Theft Laptop Backpack",
  "brand": "UrbanPack",
  "category": "mobile-accessories",
  "price": 5699,
  "oldPrice": 7499,
  "rating": 4.8,
  "reviews": 621,
  "stock": 17,
  "image": "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": false,
  "trending": false,
  "deal": false,
  "description": "UrbanPack Anti-Theft Laptop Backpack by UrbanPack \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "UrbanPack",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1024"
  }
 },
 {
  "id": 25,
  "slug": "buildbot-creative-building-blocks-500pc",
  "name": "BuildBot Creative Building Blocks 500pc",
  "brand": "BuildBot",
  "category": "toys-games",
  "price": 3999,
  "oldPrice": 5299,
  "rating": 4.9,
  "reviews": 845,
  "stock": 26,
  "image": "https://images.unsplash.com/photo-1558060370-d644479cb6f7?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1558060370-d644479cb6f7?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1558060370-d644479cb6f7?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1558060370-d644479cb6f7?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": true,
  "deal": false,
  "description": "BuildBot Creative Building Blocks 500pc by BuildBot \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "BuildBot",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1025"
  }
 },
 {
  "id": 26,
  "slug": "cuddlebear-plush-teddy-60cm",
  "name": "CuddleBear Plush Teddy 60cm",
  "brand": "CuddleBear",
  "category": "toys-games",
  "price": 2299,
  "oldPrice": 3199,
  "rating": 4.7,
  "reviews": 512,
  "stock": 33,
  "image": "https://images.unsplash.com/photo-1559454403-b8fb88521f11?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1559454403-b8fb88521f11?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1559454403-b8fb88521f11?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1559454403-b8fb88521f11?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": false,
  "trending": true,
  "deal": false,
  "description": "CuddleBear Plush Teddy 60cm by CuddleBear \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "CuddleBear",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1026"
  }
 },
 {
  "id": 27,
  "slug": "turboracer-remote-control-car-4wd",
  "name": "TurboRacer Remote Control Car 4WD",
  "brand": "TurboRacer",
  "category": "toys-games",
  "price": 6499,
  "oldPrice": 8499,
  "rating": 4.6,
  "reviews": 398,
  "stock": 13,
  "image": "https://images.unsplash.com/photo-1594787318286-3d835c1d207f?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1594787318286-3d835c1d207f?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1594787318286-3d835c1d207f?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1594787318286-3d835c1d207f?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": false,
  "deal": true,
  "description": "TurboRacer Remote Control Car 4WD by TurboRacer \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "TurboRacer",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1027"
  }
 },
 {
  "id": 28,
  "slug": "mindmaze-1000-piece-jigsaw-puzzle",
  "name": "MindMaze 1000 Piece Jigsaw Puzzle",
  "brand": "MindMaze",
  "category": "toys-games",
  "price": 1799,
  "oldPrice": 2499,
  "rating": 4.5,
  "reviews": 267,
  "stock": 44,
  "image": "https://images.unsplash.com/photo-1606092195730-5d7b9af1efc5?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1606092195730-5d7b9af1efc5?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1606092195730-5d7b9af1efc5?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1606092195730-5d7b9af1efc5?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": false,
  "trending": false,
  "deal": false,
  "description": "MindMaze 1000 Piece Jigsaw Puzzle by MindMaze \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "MindMaze",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1028"
  }
 },
 {
  "id": 29,
  "slug": "drivecomfort-memory-foam-seat-cushion",
  "name": "DriveComfort Memory Foam Seat Cushion",
  "brand": "DriveComfort",
  "category": "automotive",
  "price": 3199,
  "oldPrice": 4299,
  "rating": 4.6,
  "reviews": 733,
  "stock": 29,
  "image": "https://images.unsplash.com/photo-1503736334956-4c8f8e92946d?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1503736334956-4c8f8e92946d?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1503736334956-4c8f8e92946d?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1503736334956-4c8f8e92946d?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": false,
  "deal": false,
  "description": "DriveComfort Memory Foam Seat Cushion by DriveComfort \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "DriveComfort",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1029"
  }
 },
 {
  "id": 30,
  "slug": "autoshine-car-care-kit-12-piece",
  "name": "AutoShine Car Care Kit 12 Piece",
  "brand": "AutoShine",
  "category": "automotive",
  "price": 4499,
  "oldPrice": 5999,
  "rating": 4.7,
  "reviews": 458,
  "stock": 20,
  "image": "https://images.unsplash.com/photo-1607860108855-64acf2078ed9?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1607860108855-64acf2078ed9?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1607860108855-64acf2078ed9?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1607860108855-64acf2078ed9?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": false,
  "trending": true,
  "deal": false,
  "description": "AutoShine Car Care Kit 12 Piece by AutoShine \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "AutoShine",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1030"
  }
 },
 {
  "id": 31,
  "slug": "roadeye-dash-camera-4k-dual-lens",
  "name": "RoadEye Dash Camera 4K Dual Lens",
  "brand": "RoadEye",
  "category": "automotive",
  "price": 11999,
  "oldPrice": 15499,
  "rating": 4.8,
  "reviews": 312,
  "stock": 10,
  "image": "https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": true,
  "trending": true,
  "deal": true,
  "description": "RoadEye Dash Camera 4K Dual Lens by RoadEye \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "RoadEye",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1031"
  }
 },
 {
  "id": 32,
  "slug": "grippro-steering-wheel-cover-leather",
  "name": "GripPro Steering Wheel Cover Leather",
  "brand": "GripPro",
  "category": "automotive",
  "price": 1899,
  "oldPrice": 2599,
  "rating": 4.4,
  "reviews": 589,
  "stock": 55,
  "image": "https://images.unsplash.com/photo-1489824904134-891ab64532f1?auto=format&fit=crop&w=900&q=80",
  "gallery": [
   "https://images.unsplash.com/photo-1489824904134-891ab64532f1?auto=format&fit=crop&w=900&q=80",
   "https://images.unsplash.com/photo-1489824904134-891ab64532f1?auto=format&fit=crop&w=900&sat=-15&q=80",
   "https://images.unsplash.com/photo-1489824904134-891ab64532f1?auto=format&fit=crop&w=900&crop=entropy&q=80"
  ],
  "featured": false,
  "trending": false,
  "deal": false,
  "description": "GripPro Steering Wheel Cover Leather by GripPro \u2014 carefully selected for the JAYVA marketplace, quality-checked before dispatch and backed by easy returns across Pakistan.",
  "specs": {
   "Brand": "GripPro",
   "Warranty": "6 months",
   "Delivery": "2-4 working days",
   "Returns": "7-day easy returns",
   "SKU": "JV-1032"
  }
 }
];

// Demo shops — mirrors client/src/data/shops.js and supabase/seed.sql.
const shops = [
  { slug: 'techbazaar-pk', name: 'TechBazaar PK', ownerName: 'Ahmed Raza', email: 'seller@jayva.pk', phone: '0300-1234567', city: 'Lahore', category: 'electronics', rating: 4.8, reviews: 5210, followers: 18400, status: 'approved', verified: true, vacationMode: false, logo: '', banner: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=1600&q=80', description: 'Original electronics and mobile accessories with warranty support, dispatched from Lahore within 24 hours.', deliveryPolicy: 'Orders dispatch within 24 hours. Delivery in 2-4 working days across Pakistan.', returnsPolicy: '7-day easy returns on unused items in original packaging.', joined: '2024-03-12' },
  { slug: 'style-street', name: 'Style Street', ownerName: 'Mahnoor Fatima', email: 'hello@stylestreet.pk', phone: '0321-7654321', city: 'Karachi', category: 'fashion', rating: 4.7, reviews: 3980, followers: 12900, status: 'approved', verified: true, vacationMode: false, logo: '', banner: 'https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=1600&q=80', description: 'Everyday fashion, shoes and bags curated in Karachi - premium fabric, honest prices.', deliveryPolicy: 'Dispatch in 1-2 days, delivery in 2-5 working days.', returnsPolicy: 'Size exchange within 7 days; refund on damaged items.', joined: '2024-06-02' },
  { slug: 'ghar-decor', name: 'Ghar Decor', ownerName: 'Usman Khalid', email: 'sales@ghardecor.pk', phone: '0333-5550199', city: 'Islamabad', category: 'home-living', rating: 4.9, reviews: 1875, followers: 7600, status: 'approved', verified: true, vacationMode: false, logo: '', banner: 'https://images.unsplash.com/photo-1556228453-efd6c1ff04f6?auto=format&fit=crop&w=1600&q=80', description: 'Furniture, lighting and kitchen pieces that make a house feel like home.', deliveryPolicy: 'Careful packed delivery in 3-6 working days; large items by appointment.', returnsPolicy: '7-day returns; damaged-in-transit items replaced free.', joined: '2024-09-18' },
  { slug: 'glow-and-grace', name: 'Glow & Grace', ownerName: 'Ayesha Siddiqui', email: 'care@glowandgrace.pk', phone: '0345-8882211', city: 'Lahore', category: 'beauty', rating: 4.8, reviews: 6640, followers: 22100, status: 'approved', verified: true, vacationMode: false, logo: '', banner: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=1600&q=80', description: '100% original skincare, fragrance and grooming - sealed packs, fresh stock.', deliveryPolicy: 'Dispatch same day before 4pm; delivery in 2-4 working days.', returnsPolicy: 'Sealed items returnable within 7 days for hygiene safety.', joined: '2023-11-25' },
  { slug: 'fitpak-sports', name: 'FitPak Sports', ownerName: 'Bilal Hussain', email: 'team@fitpak.pk', phone: '0301-4447788', city: 'Faisalabad', category: 'sports', rating: 4.6, reviews: 2140, followers: 9800, status: 'approved', verified: true, vacationMode: false, logo: '', banner: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1600&q=80', description: 'Training, yoga and outdoor gear for every fitness level, tested by athletes.', deliveryPolicy: 'Dispatch in 24 hours; heavy equipment delivery in 3-5 days.', returnsPolicy: '7-day returns on unused equipment.', joined: '2024-01-30' },
  { slug: 'bazaar-junction', name: 'Bazaar Junction', ownerName: 'Hassan Javed', email: 'orders@bazaarjunction.pk', phone: '0312-9993344', city: 'Multan', category: 'toys-games', rating: 4.7, reviews: 3055, followers: 11200, status: 'approved', verified: true, vacationMode: false, logo: '', banner: 'https://images.unsplash.com/photo-1558060370-d644479cb6f7?auto=format&fit=crop&w=1600&q=80', description: 'Toys, games and automotive essentials for the whole family - fun and practical.', deliveryPolicy: 'Dispatch in 1-2 days; delivery in 2-5 working days.', returnsPolicy: '7-day easy returns, no questions on damaged items.', joined: '2024-04-14' },
];
const CATEGORY_SHOP = {
  electronics: 'techbazaar-pk', 'mobile-accessories': 'techbazaar-pk',
  fashion: 'style-street', 'home-living': 'ghar-decor', beauty: 'glow-and-grace',
  sports: 'fitpak-sports', 'toys-games': 'bazaar-junction', automotive: 'bazaar-junction',
};
for (const product of products) {
  // Demo promoted percents: featured sellers chose 10%, trending 5%, rest minimum 3%.
  if (product.promoPercent === undefined) product.promoPercent = product.featured ? 10 : product.trending ? 5 : 3;
  product.shopSlug = CATEGORY_SHOP[product.category] || 'techbazaar-pk';
  product.shopName = shops.find((s) => s.slug === product.shopSlug).name;
}

module.exports = { categories, products, shops };

