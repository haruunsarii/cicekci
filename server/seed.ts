import { db } from './db.js'

function nowIso(): string {
  return new Date().toISOString()
}

export function seedDatabase(): void {
  const now = nowIso()

  const settingsCount = (db.prepare('SELECT COUNT(*) as c FROM store_settings').get() as { c: number }).c
  if (settingsCount === 0) {
    db.prepare(`
      INSERT INTO store_settings (
        id, store_name, phone, whatsapp, open_time, close_time, working_days,
        same_day_cutoff, delivery_slots, iban, bank_name, account_holder,
        orders_enabled, orders_disabled_message, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      1,
      'Çiçekçi',
      '+90 555 000 00 00',
      '905550000000',
      '09:00',
      '19:00',
      JSON.stringify([0, 1, 2, 3, 4, 5, 6]),
      '16:00',
      JSON.stringify(['09:00-12:00', '12:00-15:00', '15:00-18:00']),
      'TR12 0006 2000 0000 0006 2987 41',
      'Garanti BBVA',
      'Çiçekçi Çiçekçilik Tic. Ltd. Şti.',
      1,
      'Şu anda online sipariş alamıyoruz.',
      now
    )
  }

  db.prepare(
    `UPDATE store_settings SET store_name = 'Çiçekçi', updated_at = ? WHERE store_name = 'Çiçekçiw'`
  ).run(now)
  db.prepare(
    `UPDATE store_settings SET account_holder = 'Çiçekçi Çiçekçilik Tic. Ltd. Şti.', updated_at = ? WHERE account_holder = 'Çiçekçiw Çiçekçilik Tic. Ltd. Şti.'`
  ).run(now)

  const bannersCount = (db.prepare('SELECT COUNT(*) as c FROM banners').get() as { c: number }).c
  if (bannersCount === 0) {
    const insertBanner = db.prepare(
      'INSERT INTO banners (image_url, alt_text, sort_order, is_active, created_at) VALUES (?, ?, ?, 1, ?)'
    )
    insertBanner.run('/banners/banner-1.jpg', 'Pudra şakayıklar ve ipek kurdeleli özel buket seçkisi', 1, now)
    insertBanner.run('/banners/banner-2.jpg', 'Kadife kırmızı güllerle hazırlanan romantik koleksiyon', 2, now)
    insertBanner.run('/banners/banner-3.jpg', 'Akdeniz kır çiçekleri ve okaliptus mevsim buketi', 3, now)
  }

  const categoriesCount = (db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number }).c
  if (categoriesCount === 0) {
    const insertCat = db.prepare(
      'INSERT INTO categories (name, slug, sort_order, is_active) VALUES (?, ?, ?, 1)'
    )
    insertCat.run('Güller', 'guller', 1)
    insertCat.run('Şakayıklar', 'sakayiklar', 2)
    insertCat.run('Kır Çiçekleri', 'kir-cicekleri', 3)
    insertCat.run('Sevgililer Günü', 'sevgililer-gunu', 4)
    insertCat.run('Doğum Günü', 'dogum-gunu', 5)
    insertCat.run('Yeni Doğan', 'yeni-dogan', 6)
  }

  const productsCount = (db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }).c
  if (productsCount === 0) {
    const catRows = db.prepare('SELECT id, slug FROM categories').all() as Array<{ id: number; slug: string }>
    const catMap = new Map(catRows.map((c) => [c.slug, c.id]))

    const insertProduct = db.prepare(`
      INSERT INTO products (
        name, slug, description, price, image_url, color_code, is_active, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
    `)
    const linkCat = db.prepare('INSERT INTO product_categories (product_id, category_id) VALUES (?, ?)')

    const demoProducts = [
      {
        name: 'Kırmızı Kadife Gül Buketi',
        slug: 'kirmizi-kadife-gul-buketi',
        description:
          'İthal ekvador kadife kırmızı güller, taze yeşillikler, doğal kraft ambalaj ve bordo saten kurdele ile özenle bağlanan zamansız tutku buketi.',
        price: 1850,
        image_url: '/products/bouquet-1.webp',
        color_code: '#5B1220',
        categories: ['guller', 'sevgililer-gunu'],
      },
      {
        name: 'Pudra Şakayık & Beyaz Gül',
        slug: 'pudra-sakayik-beyaz-gul',
        description:
          'Katmerli pudra pembe şakayıklar, krem çardak gülleri ve gümüş okaliptus yapraklarının yumuşak pastel kâğıtla buluştuğu zarif aranjman.',
        price: 2650,
        image_url: '/products/bouquet-2.webp',
        color_code: '#E8C4CC',
        categories: ['sakayiklar', 'dogum-gunu'],
      },
      {
        name: 'Güneş Işığı Ayçiçeği Buketi',
        slug: 'gunes-isigi-aycicegi-buketi',
        description:
          'Canlı sarı ayçiçekleri, taze bahçe yeşillikleri ve hasır jüt ip detaylarıyla günün her anına sıcak bir enerji taşıyan neşeli buket.',
        price: 1350,
        image_url: '/products/bouquet-3.webp',
        color_code: '#C98A1A',
        categories: ['kir-cicekleri', 'dogum-gunu'],
      },
      {
        name: 'Beyaz Casablanca Lilyum',
        slug: 'beyaz-casablanca-lilyum',
        description:
          'Yoğun kokulu beyaz casablanca zambakları ve açmaya hazır taze tomurcuklarıyla saf, duru ve göz alıcı bir tebrik buketi.',
        price: 1950,
        image_url: '/products/bouquet-4.webp',
        color_code: '#D8E4DC',
        categories: ['yeni-dogan', 'guller'],
      },
      {
        name: 'Bahar Rüyası Renkli Laleler',
        slug: 'bahar-ruyasi-renkli-laleler',
        description:
          'Kırmızı, sarı, pembe ve mor lalelerin canlı uyumunu gri mat ambalaj ve pembe kurdele ile dengeleyen modern bahar seçkisi.',
        price: 1650,
        image_url: '/products/bouquet-5.webp',
        color_code: '#C84B61',
        categories: ['dogum-gunu', 'kir-cicekleri'],
      },
      {
        name: 'Toros Lavanta & Okaliptus',
        slug: 'toros-lavanta-okaliptus',
        description:
          'Mis kokulu lavanta başakları, başak pampasları ve yuvarlak yapraklı okaliptus dallarının ham keten sargıyla sunulan doğal buketi.',
        price: 1250,
        image_url: '/products/bouquet-6.webp',
        color_code: '#3E4F46',
        categories: ['kir-cicekleri'],
      },
      {
        name: 'Kır Papatyaları & Mavi Esinti',
        slug: 'kir-papatyalari-mavi-esinti',
        description:
          'Büyük beyaz papatyalar, cipso dokunuşları ve mavi peygamber çiçekleriyle Akdeniz sabahlarını anımsatan ferah ve içten tasarım.',
        price: 1400,
        image_url: '/products/bouquet-7.webp',
        color_code: '#A8C4DC',
        categories: ['kir-cicekleri', 'yeni-dogan'],
      },
      {
        name: 'Saf Beyaz Gül & Cipso',
        slug: 'saf-beyaz-gul-cipso',
        description:
          'Kar beyazı güllerin narin cipso bulutlarıyla sarmalandığı, fildişi ambalaj ve krem kurdele ile tamamlanan asil buket.',
        price: 2150,
        image_url: '/products/bouquet-9.webp',
        color_code: '#E9E2D6',
        categories: ['guller', 'yeni-dogan'],
      },
      {
        name: 'Mercan Şakayık & Şeftali Ranunculus',
        slug: 'mercan-sakayik-seftali-ranunculus',
        description:
          'Mercan tonlu büyük şakayıklar, şeftali rengi ranunculus çiçekleri ve okaliptus sürgünleriyle hazırlanmış imza koleksiyon buketi.',
        price: 2850,
        image_url: '/products/bouquet-10.webp',
        color_code: '#C86452',
        categories: ['sakayiklar', 'sevgililer-gunu'],
      },
    ]

    demoProducts.forEach((p, idx) => {
      const info = insertProduct.run(
        p.name,
        p.slug,
        p.description,
        p.price,
        p.image_url,
        p.color_code,
        idx + 1,
        now,
        now
      )
      const productId = Number(info.lastInsertRowid)
      for (const catSlug of p.categories) {
        const catId = catMap.get(catSlug)
        if (catId) {
          linkCat.run(productId, catId)
        }
      }
    })
  }

  const addonsCount = (db.prepare('SELECT COUNT(*) as c FROM addons').get() as { c: number }).c
  if (addonsCount === 0) {
    const insertAddon = db.prepare(
      'INSERT INTO addons (name, description, price, image_url, is_active, sort_order) VALUES (?, ?, ?, ?, 1, ?)'
    )
    insertAddon.run('El Yapımı Belçika Çikolatası', '12 adet fındıklı ve sütlü pralin kutusu', 380, '/addons/chocolate.svg', 1)
    insertAddon.run('Minimalist Cam Vazo', 'Buketinize uyumlu şeffaf silindir cam vazo', 420, '/addons/vase.svg', 2)
    insertAddon.run('Kalp Folyo Balon', 'Helyumlu parlak kalp balon', 180, '/addons/balloon.svg', 3)
    insertAddon.run('Yumuşak Pelüş Ayıcık', '25 cm krem kurdeleli hediye pelüş', 490, '/addons/plush.svg', 4)
  }

  const zonesCount = (db.prepare('SELECT COUNT(*) as c FROM delivery_zones').get() as { c: number }).c
  if (zonesCount === 0) {
    const insertZone = db.prepare(
      'INSERT INTO delivery_zones (city, district, neighborhood, delivery_fee, is_active) VALUES (?, ?, ?, ?, ?)'
    )
    const zones: Array<[string, string, number, number]> = [
      // Muratpaşa
      ['Muratpaşa', 'Fener', 0, 1],
      ['Muratpaşa', 'Şirinyalı', 0, 1],
      ['Muratpaşa', 'Çağlayan', 0, 1],
      ['Muratpaşa', 'Güzeloba', 75, 1],
      ['Muratpaşa', 'Yeşilbahçe', 0, 1],
      ['Muratpaşa', 'Gençlik', 0, 1],
      ['Muratpaşa', 'Kızılsaray', 0, 1],
      ['Muratpaşa', 'Meltem', 0, 1],
      ['Muratpaşa', 'Bahçelievler', 0, 1],
      ['Muratpaşa', 'Yüksekalan', 0, 1],
      ['Muratpaşa', 'Etiler', 0, 1],
      ['Muratpaşa', 'Kırcami', 50, 1],
      ['Muratpaşa', 'Ermenek', 120, 0],
      // Konyaaltı
      ['Konyaaltı', 'Liman', 50, 1],
      ['Konyaaltı', 'Hurma', 75, 1],
      ['Konyaaltı', 'Gürsu', 50, 1],
      ['Konyaaltı', 'Altınkum', 50, 1],
      ['Konyaaltı', 'Arapsuyu', 50, 1],
      ['Konyaaltı', 'Uncalı', 60, 1],
      ['Konyaaltı', 'Molla Yusuf', 75, 1],
      ['Konyaaltı', 'Sarısu', 100, 1],
      ['Konyaaltı', 'Toros', 60, 1],
      ['Konyaaltı', 'Siteler', 60, 1],
      // Kepez
      ['Kepez', 'Dokuma (Fabrikalar)', 75, 1],
      ['Kepez', 'Özgürlük', 75, 1],
      ['Kepez', 'Kültür', 75, 1],
      ['Kepez', 'Ahatlı', 75, 1],
      ['Kepez', 'Yeni Emek', 90, 1],
      ['Kepez', 'Gülveren', 80, 1],
      ['Kepez', 'Barış', 90, 1],
      ['Kepez', 'Varsak Karşıyaka', 140, 0],
      ['Kepez', 'Kepezaltı', 120, 0],
      // Aksu
      ['Aksu', 'Altıntaş', 120, 1],
      ['Aksu', 'Kundu', 150, 1],
      ['Aksu', 'Pınarlı', 180, 0],
      ['Aksu', 'Çalkaya', 160, 0],
      // Döşemealtı
      ['Döşemealtı', 'Yeniköy', 180, 1],
      ['Döşemealtı', 'Yeşilbayır', 180, 1],
      ['Döşemealtı', 'Bahçeyaka', 200, 0],
      ['Döşemealtı', 'Çıplaklı', 220, 0],
    ]

    for (const [district, neighborhood, fee, active] of zones) {
      insertZone.run('Antalya', district, neighborhood, fee, active)
    }
  }

  const demoStems: Array<[string, string, string, string, number, string, string, string, number]> = [
    ['Kırmızı Ekvador Gülü', 'kirmizi-ekvador-gulu', 'Ana Çiçek', 'Uzun ömürlü kadife kırmızı gül dalı', 145, '#8B1E2E', 'rose', '/stems/kirmizi-ekvador-gulu.png', 1],
    ['Saf Beyaz Gül', 'saf-beyaz-gul', 'Ana Çiçek', 'Zarif ve duru beyaz gül dalı', 140, '#F4EFE6', 'rose', '/stems/saf-beyaz-gul.png', 2],
    ['Pudra Pembe Şakayık', 'pudra-pembe-sakayik', 'Ana Çiçek', 'Katmerli pastel pembe şakayık dalı', 240, '#E8B4C0', 'peony', '/stems/pudra-pembe-sakayik.png', 3],
    ['Mercan Şakayık', 'mercan-sakayik', 'Ana Çiçek', 'Canlı mercan tonlarında dolgun şakayık', 250, '#D46A5B', 'peony', '/stems/mercan-sakayik.png', 4],
    ['Güneş Ayçiçeği', 'gunes-aycicegi', 'Ana Çiçek', 'Enerjik altın sarısı büyük ayçiçeği', 130, '#E3A325', 'sunflower', '/stems/gunes-aycicegi.png', 5],
    ['Beyaz Casablanca Lilyum', 'beyaz-casablanca-lilyum', 'Ana Çiçek', 'Mis kokulu çok tomurcuklu beyaz zambak', 210, '#EEF2ED', 'lily', '/stems/beyaz-casablanca-lilyum.png', 6],
    ['Bahar Lalesi', 'bahar-lalesi', 'Ana Çiçek', 'Renkli taze mevsim lalesi dalı', 95, '#D14D68', 'tulip', '/stems/bahar-lalesi.png', 7],
    ['Kır Papatyası', 'kir-papatyasi', 'Tamamlayıcı', 'Neşeli beyaz yapraklı kır papatyası dalı', 75, '#F6F2E4', 'daisy', '/stems/kir-papatyasi.png', 8],
    ['Toros Lavanta Demeti', 'toros-lavanta-demeti', 'Tamamlayıcı', 'Doğal kokulu lavanta başakları', 85, '#6E786E', 'lavender', '/stems/toros-lavanta-demeti.png', 9],
    ['Gümüş Okaliptus & Cipso', 'gumus-okaliptus-cipso', 'Yeşillik', 'Bukete hacim ve ferahlık katan yeşillik', 65, '#6D8B7B', 'eucalyptus', '/stems/gumus-okaliptus-cipso.png', 10],
  ]

  const stemsCount = (db.prepare('SELECT COUNT(*) as c FROM flower_stems').get() as { c: number }).c
  if (stemsCount === 0) {
    const insertStem = db.prepare(`
      INSERT INTO flower_stems (
        name, slug, category, description, unit_price, color_code, flower_shape, image_url, is_active, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `)

    for (const row of demoStems) {
      insertStem.run(...row)
    }
  } else {
    const upgradeStemImg = db.prepare(
      "UPDATE flower_stems SET image_url = ? WHERE slug = ? AND image_url LIKE '/products/%'"
    )
    for (const row of demoStems) {
      upgradeStemImg.run(row[7], row[1])
    }
  }

  // Seed default bouquet size variants (Standart / Büyük / Deluxe) for products missing variants
  const defaultSizeVariants = JSON.stringify([
    { label: 'Standart', stemsNote: 'Klasik dolgunluk', priceDelta: 0 },
    { label: 'Büyük', stemsNote: '+%45 ekstra çiçek', priceDelta: 450 },
    { label: 'Deluxe', stemsNote: 'Gösterişli özel aranjman', priceDelta: 950 },
  ])
  db.prepare(
    "UPDATE products SET size_variants_json = ? WHERE size_variants_json IS NULL OR size_variants_json = '' OR size_variants_json = '[]'"
  ).run(defaultSizeVariants)

  // Seed demo coupon codes
  const couponsCount = (db.prepare('SELECT COUNT(*) as c FROM coupons').get() as { c: number }).c
  if (couponsCount === 0) {
    const insertCoupon = db.prepare(`
      INSERT INTO coupons (
        code, discount_type, discount_value, min_order_amount, max_uses, used_count, expires_at, is_active, created_at
      ) VALUES (?, ?, ?, ?, ?, 0, ?, 1, ?)
    `)
    insertCoupon.run('HOSGELDIN10', 'percent', 10, 500, 500, '2028-12-31', now)
    insertCoupon.run('ANTALYA150', 'fixed', 150, 1500, 200, '2028-12-31', now)
  }
}
