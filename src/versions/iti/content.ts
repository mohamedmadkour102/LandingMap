/**
 * ITI Group landing page — all copy and map data, English + Arabic + Spanish.
 *
 * Sources, in order of authority:
 *  1. "Group Companies Description.docx" (client, Nov 2026) — company profiles, facts, About copy, stats.
 *  2. "ITI Brief.pdf" (2026 corporate brief) — investments, project status, items the Word file does not cover.
 *  3. The brand guideline.
 * Open questions for the client (contradictions inside the Word file) are listed in docs/ITI_ASSET_MAP.md.
 *
 * Arabic and Spanish copy are first translations and must be reviewed by the ITI team before launch.
 * Photos are keys into the curated image set (see scripts/build-assets.mjs and ./media.ts).
 */

export type Lang = 'en' | 'ar' | 'es'
export type L = Record<Lang, string>
/** the page's languages, in the order the language menu lists them; each is named in itself */
export const LANGS: Lang[] = ['en', 'ar', 'es']
export const LANG_NAMES: L = { en: 'English', ar: 'العربية', es: 'Español' }

export const PLACEHOLDER_URL = 'https://www.iti-spain.com'

/* ------------------------------------------------------------------ */
/* Brand palette (guideline p.27–30)                                   */
/* ------------------------------------------------------------------ */

export const BRAND = {
  navy: '#053552',
  steel: '#215c7e',
  mist: '#e2e7e8',
  copper: '#a9613a',
} as const

/* ------------------------------------------------------------------ */
/* Sectors — secondary colours are division identifiers only,          */
/* used on the map pins and card accents, never as backgrounds.        */
/* ------------------------------------------------------------------ */

export type SectorId = 'cement-plants' | 'cement-terminals' | 'metals' | 'port-terminals'

/** Sector colours — readable on the map pins and matched 1:1 on the chips */
export const SECTORS: Record<SectorId, { color: string; label: L }> = {
  'cement-plants': {
    color: '#c4a574',
    label: { en: 'Cement Plants', ar: 'مصانع الأسمنت', es: 'Plantas de cemento' },
  },
  'cement-terminals': {
    color: '#9a9086',
    label: { en: 'Cement Terminals', ar: 'محطات الأسمنت', es: 'Terminales de cemento' },
  },
  metals: {
    color: '#a7b0b5',
    label: { en: 'Non-Ferrous Metals', ar: 'المعادن غير الحديدية', es: 'Metales no ferrosos' },
  },
  'port-terminals': {
    color: '#7ea0d4',
    label: { en: 'Port Terminals', ar: 'المحطات البحرية', es: 'Terminales portuarias' },
  },
}

export const SECTOR_ORDER: SectorId[] = ['cement-plants', 'cement-terminals', 'metals', 'port-terminals']

/* ------------------------------------------------------------------ */
/* Markets                                                             */
/* ------------------------------------------------------------------ */

export type MarketId = 'egypt' | 'usa' | 'europe' | 'saudi'
export type PlantMarket = 'egypt' | 'usa' | 'europe'

export interface Market {
  id: MarketId
  /** ISO 3166-1 numeric codes (world-atlas feature ids) */
  iso: string[]
  /** Countries still under construction inside the market (shown with a dashed outline) */
  isoUnderConstruction?: string[]
  name: L
  /** Shorter label for the map marker, where the full name would run under the side panels */
  mapName?: L
  /** Where the map marker sits — [lat, lng] */
  anchor: [number, number]
  /** Area the camera frames when the market is selected — [lat, lng][] */
  frame: [number, number][]
  /** "plants": zoom to site level with pins. "overview": country highlight + overview card only. */
  depth: 'plants' | 'overview'
  investment: string
  headline: L
  summary: L
  points?: L[]
  /** Image key (see media.ts) */
  photo: string
  /** Sector mood image, not a photo of the actual site */
  illustrative?: boolean
}

/** Order matters: scripts/build-globe-data.mjs tags the globe's dot matrix with these indexes */
export const MARKETS: Market[] = [
  {
    id: 'egypt',
    iso: ['818'],
    name: { en: 'Egypt', ar: 'مصر', es: 'Egipto' },
    anchor: [27.2, 30.2],
    frame: [
      [31.7, 24.7],
      [31.4, 34.4],
      [21.9, 25.0],
      [22.0, 35.6],
    ],
    depth: 'plants',
    investment: '$370M',
    headline: {
      en: 'Five operational cement plants, three projects underway.',
      ar: 'خمسة مصانع أسمنت عاملة، وثلاثة مشروعات قيد التنفيذ.',
      es: 'Cinco plantas de cemento en operación y tres proyectos en marcha.',
    },
    summary: {
      en: 'A long-standing industrial investor in Egypt, operating a vertically integrated cement production and logistics network, now advancing $370 million in new projects.',
      ar: 'مستثمر صناعي راسخ في مصر، يدير شبكة متكاملة رأسيًا لإنتاج الأسمنت والخدمات اللوجستية، ويمضي اليوم في مشروعات جديدة بقيمة 370 مليون دولار.',
      es: 'Un inversor industrial de larga trayectoria en Egipto, que opera una red de producción y logística de cemento integrada verticalmente y que ahora impulsa nuevos proyectos por 370 millones de dólares.',
    },
    photo: 'amreyah-aerial',
  },
  {
    id: 'usa',
    iso: ['840'],
    name: { en: 'United States', ar: 'الولايات المتحدة', es: 'Estados Unidos' },
    anchor: [33.5, -90],
    frame: [
      [48.5, -124],
      [47, -68],
      [25, -97.5],
      [25, -80.5],
      [30, -117],
    ],
    depth: 'plants',
    investment: '$450M',
    headline: {
      en: 'Multi-purpose terminals and a precast manufacturing facility.',
      ar: 'محطات متعددة الأغراض ومنشأة لتصنيع الخرسانة سابقة الصب.',
      es: 'Terminales multipropósito y una planta de prefabricados.',
    },
    summary: {
      en: 'Through SESCO Cement, the Group imports, stores and distributes cement across the Gulf Coast and the Southeast, with around 350,000 tonnes of storage in Houston and Tampa — backed by $450 million of strategic investment.',
      ar: 'عبر SESCO للأسمنت، تستورد المجموعة الأسمنت وتخزّنه وتوزّعه على امتداد ساحل الخليج والجنوب الشرقي، بسعة تخزين تقارب 350 ألف طن في هيوستن وتامبا، تدعمها استثمارات استراتيجية بقيمة 450 مليون دولار.',
      es: 'A través de SESCO Cement, el Grupo importa, almacena y distribuye cemento en la Costa del Golfo y el sureste, con unas 350.000 toneladas de almacenamiento en Houston y Tampa, respaldadas por 450 millones de dólares de inversión estratégica.',
    },
    photo: 'market-usa',
  },
  {
    id: 'europe',
    iso: ['616', '528', '380', '826'],
    isoUnderConstruction: ['826'],
    name: { en: 'Europe', ar: 'أوروبا', es: 'Europa' },
    anchor: [49.5, 11],
    frame: [
      [56.4, -5.5],
      [56.2, 21.5],
      [50.6, 24.4],
      [43.4, 14.8],
      [43.6, 2.5],
      [50.2, -5.8],
    ],
    depth: 'plants',
    investment: '$110M',
    headline: {
      en: 'White cement distribution and terminals.',
      ar: 'توزيع الأسمنت الأبيض ومحطاته.',
      es: 'Distribución de cemento blanco y terminales.',
    },
    summary: {
      en: 'Royal Cement EU represents Royal El Minya Cement across Europe from Poland, with operational cement terminals in Poland, Italy and the Netherlands.',
      ar: 'تمثّل Royal Cement EU أسمنت المنيا رويال في أنحاء أوروبا انطلاقًا من بولندا، مع محطات أسمنت عاملة في بولندا وإيطاليا وهولندا.',
      es: 'Royal Cement EU representa a Royal El Minya Cement en toda Europa desde Polonia, con terminales de cemento en operación en Polonia, Italia y los Países Bajos.',
    },
    points: [
      { en: 'Operational: Poland, Netherlands, Italy', ar: 'عاملة: بولندا، هولندا، إيطاليا', es: 'En operación: Polonia, Países Bajos, Italia' },
      {
        en: 'Expansion: large-scale port cement terminal under construction in the United Kingdom',
        ar: 'توسّع: محطة أسمنت بحرية كبرى قيد الإنشاء في المملكة المتحدة',
        es: 'Expansión: terminal portuaria de cemento a gran escala en construcción en el Reino Unido',
      },
    ],
    photo: 'eu-benelux',
  },
  {
    id: 'saudi',
    iso: ['682'],
    name: { en: 'Saudi Arabia', ar: 'المملكة العربية السعودية', es: 'Arabia Saudí' },
    mapName: { en: 'Saudi Arabia', ar: 'السعودية', es: 'Arabia Saudí' },
    anchor: [24, 45],
    frame: [
      [32.2, 36.5],
      [29.0, 48.5],
      [22.5, 55.7],
      [16.4, 42.8],
      [17.0, 52.0],
    ],
    depth: 'overview',
    investment: '$120M',
    headline: { en: 'Grinding plants.', ar: 'مصانع الطحن.', es: 'Plantas de molienda.' },
    summary: {
      en: 'Two secondary cementitious material plants with 4 MTons annual capacity, supporting sustainable and low-carbon construction.',
      ar: 'مصنعان للمواد الأسمنتية التكميلية بطاقة سنوية تبلغ 4 ملايين طن، يدعمان البناء المستدام منخفض الكربون.',
      es: 'Dos plantas de materiales cementantes suplementarios con una capacidad anual de 4 Mt, al servicio de una construcción sostenible y baja en carbono.',
    },
    points: [
      {
        en: 'GGBFS, ground pozzolana and green cement (slag & pozzolanic)',
        ar: 'خبث الأفران العالية المطحون، والبوزولانا المطحونة، والأسمنت الأخضر',
        es: 'GGBFS, puzolana molida y cemento verde (de escoria y puzolánico)',
      },
      { en: 'Plant 1 operational Q4 2026 · Plant 2 Q3 2027', ar: 'المصنع الأول: الربع الرابع 2026 · المصنع الثاني: الربع الثالث 2027', es: 'Planta 1 en operación en el T4 de 2026 · Planta 2 en el T3 de 2027' },
      {
        en: 'Direct distribution of Royal El Minya white cement',
        ar: 'توزيع مباشر للأسمنت الأبيض من أسمنت المنيا رويال',
        es: 'Distribución directa del cemento blanco de Royal El Minya',
      },
    ],
    photo: 'saudi',
    illustrative: true,
  },
]

/* ------------------------------------------------------------------ */
/* Assets — site-level detail for Egypt, the United States and Europe  */
/* ------------------------------------------------------------------ */

export interface Fact {
  k: L
  v: L
}

export interface Asset {
  id: string
  market: PlantMarket
  name: string
  /** Company the site belongs to, when the site name alone does not say it */
  parent?: string
  monogram: string
  city: L
  /** City cluster the pin fans out from (sites sharing a city never overlap) */
  hub?: string
  /** [lat, lng] — approximate, city-level */
  coords: [number, number]
  sector: SectorId
  status: 'operational' | 'construction'
  kind: L
  /** "Operational since 1989" / "Completion Q4 2026" etc. */
  milestone: L
  investment?: string
  headline?: L
  /** One short paragraph — about 120–175 characters, so every card reads at the same size */
  about: L
  /** The card shows the first two; any others are kept here for reference */
  facts?: Fact[]
  /** Image key (see media.ts) */
  photo: string
  /** Sector mood image, not a photo of the actual site */
  illustrative?: boolean
  logo?: string
  url: string
}

const f = (en: string, ar: string, ven: string, var_: string, es: string, ves: string): Fact => ({ k: { en, ar, es }, v: { en: ven, ar: var_, es: ves } })

export const ASSETS: Asset[] = [
  /* ---------------- Egypt ---------------- */
  {
    id: 'amreyah',
    market: 'egypt',
    name: 'Amreyah Cement',
    monogram: 'AMR',
    city: { en: 'Alexandria', ar: 'الإسكندرية', es: 'Alejandría' },
    hub: 'Alexandria',
    coords: [30.97, 29.78],
    sector: 'cement-plants',
    status: 'operational',
    kind: { en: 'Grey Cement Plant', ar: 'مصنع أسمنت رمادي', es: 'Planta de cemento gris' },
    milestone: { en: 'Operational since 1987', ar: 'يعمل منذ 1987', es: 'En operación desde 1987' },
    headline: { en: 'Building on a legacy since 1987', ar: 'نبني على إرثٍ منذ 1987', es: 'Construyendo sobre un legado desde 1987' },
    about: {
      en: 'Integrated grey cement manufacturing in Alexandria since 1987. Three production lines serve more than 700 clients across Egypt and six international markets.',
      ar: 'تصنيع متكامل للأسمنت الرمادي في الإسكندرية منذ 1987. تخدم خطوطها الثلاثة أكثر من 700 عميل في مصر وستة أسواق دولية.',
      es: 'Fabricación integrada de cemento gris en Alejandría desde 1987. Tres líneas de producción abastecen a más de 700 clientes en Egipto y en seis mercados internacionales.',
    },
    facts: [
      f('Annual capacity', 'الطاقة السنوية', '5.5 million tonnes', '5.5 مليون طن', 'Capacidad anual', '5,5 millones de toneladas'),
      f('Workforce', 'القوى العاملة', '1,000+', '+1,000', 'Plantilla', '1.000+'),
      f('Production lines', 'خطوط الإنتاج', '3', '3', 'Líneas de producción', '3'),
      f('Clients', 'العملاء', '700+', '+700', 'Clientes', '700+'),
      f('Mega projects', 'مشروعات كبرى', '50+', '+50', 'Megaproyectos', '50+'),
      f('Markets', 'الأسواق', 'Egypt + 6 international', 'مصر + 6 أسواق دولية', 'Mercados', 'Egipto + 6 internacionales'),
    ],
    photo: 'amreyah',
    logo: '/iti/logos/amreyah.png',
    url: 'https://www.amreyahcement.com',
  },
  {
    id: 'cimpor',
    market: 'egypt',
    name: 'Cimpor Cement Egypt',
    monogram: 'CIM',
    city: { en: 'Alexandria', ar: 'الإسكندرية', es: 'Alejandría' },
    hub: 'Alexandria',
    coords: [30.83, 30.02],
    sector: 'cement-plants',
    status: 'operational',
    kind: { en: 'Grey Cement Plant', ar: 'مصنع أسمنت رمادي', es: 'Planta de cemento gris' },
    milestone: { en: 'Operational since 2004', ar: 'يعمل منذ 2004', es: 'En operación desde 2004' },
    about: {
      en: 'A grey cement plant in Alexandria, operating since 2004 as part of the Group’s vertically integrated cement network in Egypt.',
      ar: 'مصنع أسمنت رمادي في الإسكندرية، يعمل منذ 2004 ضمن شبكة الأسمنت المتكاملة رأسيًا للمجموعة في مصر.',
      es: 'Una planta de cemento gris en Alejandría, en operación desde 2004 como parte de la red de cemento integrada verticalmente del Grupo en Egipto.',
    },
    facts: [
      f('Product', 'المنتج', 'Grey cement', 'أسمنت رمادي', 'Producto', 'Cemento gris'),
      f('In operation since', 'يعمل منذ', '2004', '2004', 'En operación desde', '2004'),
    ],
    photo: 'cimpor',
    illustrative: true,
    url: PLACEHOLDER_URL,
  },
  {
    id: 'ventura',
    market: 'egypt',
    name: 'Ventura Cables',
    monogram: 'VEN',
    city: { en: 'Alexandria', ar: 'الإسكندرية', es: 'Alejandría' },
    hub: 'Alexandria',
    coords: [30.8, 29.53],
    sector: 'metals',
    status: 'construction',
    kind: { en: 'Power Cables & Conductors', ar: 'كابلات القوى والموصلات', es: 'Cables de energía y conductores' },
    milestone: { en: 'Completion Q3 2026', ar: 'الاكتمال: الربع الثالث 2026', es: 'Finalización en el T3 de 2026' },
    investment: '$80M',
    headline: { en: 'Connecting power to progress', ar: 'نوصل الطاقة بالتقدّم', es: 'Conectando la energía con el progreso' },
    about: {
      en: 'Power cables and overhead conductors for energy, infrastructure and construction, made on advanced European machinery from wire drawing to sheathing.',
      ar: 'كابلات قوى وموصلات هوائية لقطاعات الطاقة والبنية التحتية والإنشاءات، تُصنَّع بمعدات أوروبية متقدمة من السحب حتى التغليف.',
      es: 'Cables de energía y conductores aéreos para energía, infraestructuras y construcción, fabricados con maquinaria europea avanzada, desde el trefilado hasta el recubrimiento.',
    },
    facts: [
      f('Range', 'المنتجات', 'Low- to high-voltage cables', 'كابلات جهد منخفض إلى عالٍ', 'Gama', 'Cables de baja a alta tensión'),
      f('Markets', 'الأسواق', 'Egypt, Middle East, global', 'مصر والشرق الأوسط وعالميًا', 'Mercados', 'Egipto, Oriente Medio, global'),
      f('Also', 'إضافةً إلى', 'Overhead conductors', 'الموصلات الهوائية', 'Además', 'Conductores aéreos'),
    ],
    photo: 'ventura',
    illustrative: true,
    logo: '/iti/logos/ventura.png',
    url: 'https://venturacables.com',
  },
  {
    id: 'european',
    market: 'egypt',
    name: 'European Co.',
    monogram: 'EUR',
    city: { en: 'Al Dekheila Port, Alexandria', ar: 'ميناء الدخيلة، الإسكندرية', es: 'Puerto de Al Dekheila, Alejandría' },
    hub: 'Alexandria',
    coords: [31.13, 29.8],
    sector: 'port-terminals',
    status: 'construction',
    kind: { en: 'Cement Export Terminal', ar: 'محطة تصدير الأسمنت', es: 'Terminal de exportación de cemento' },
    milestone: { en: 'Completion Q4 2026', ar: 'الاكتمال: الربع الرابع 2026', es: 'Finalización en el T4 de 2026' },
    headline: { en: 'Connecting cement to global markets', ar: 'نربط الأسمنت بالأسواق العالمية', es: 'Conectando el cemento con los mercados globales' },
    about: {
      en: 'Cement export terminals at Al Dekheila Port, Alexandria: the link that carries the Group’s Egyptian cement from its plants to global markets.',
      ar: 'محطات تصدير الأسمنت في ميناء الدخيلة بالإسكندرية: الحلقة التي تنقل أسمنت المجموعة المصري من مصانعها إلى الأسواق العالمية.',
      es: 'Terminales de exportación de cemento en el puerto de Al Dekheila, Alejandría: el eslabón que lleva el cemento egipcio del Grupo desde sus plantas hasta los mercados globales.',
    },
    facts: [
      f('Storage', 'سعة التخزين', '75,000 tonnes', '75 ألف طن', 'Almacenamiento', '75.000 toneladas'),
      f('Throughput', 'المناولة السنوية', '2 million+ t / year', '+2 مليون طن سنويًا', 'Movimiento anual', 'Más de 2 millones t / año'),
      f('Operations', 'العمليات', 'Cement terminal & export handling', 'تشغيل محطات الأسمنت ومناولة التصدير', 'Operaciones', 'Terminal de cemento y gestión de exportaciones'),
    ],
    photo: 'european',
    logo: '/iti/logos/european.png',
    url: PLACEHOLDER_URL,
  },
  {
    id: 'royal-elminya',
    market: 'egypt',
    name: 'Royal El Minya Cement',
    monogram: 'REC',
    city: { en: 'El Minya', ar: 'المنيا', es: 'El Minya' },
    hub: 'El Minya',
    coords: [28.32, 30.6],
    sector: 'cement-plants',
    status: 'operational',
    kind: { en: 'White Cement Plant', ar: 'مصنع أسمنت أبيض', es: 'Planta de cemento blanco' },
    milestone: { en: 'Producing since 2010', ar: 'ينتج منذ 2010', es: 'Produciendo desde 2010' },
    headline: { en: 'White cement. Global reach.', ar: 'أسمنت أبيض. وصول عالمي.', es: 'Cemento blanco. Alcance global.' },
    about: {
      en: 'White Portland and white masonry cement made from El Minya’s limestone, for architectural, decorative and construction use around the world.',
      ar: 'أسمنت بورتلاندي أبيض وأسمنت مبانٍ أبيض من حجر المنيا الجيري، للتطبيقات المعمارية والزخرفية والإنشائية حول العالم.',
      es: 'Cemento Portland blanco y cemento blanco de albañilería elaborados con la caliza de El Minya, para usos arquitectónicos, decorativos y de construcción en todo el mundo.',
    },
    facts: [
      f('Export markets', 'أسواق التصدير', '25+ countries', 'أكثر من 25 دولة', 'Mercados de exportación', 'Más de 25 países'),
      f('Direct distribution', 'التوزيع المباشر', '4 countries', '4 دول', 'Distribución directa', '4 países'),
      f('Established', 'التأسيس', '2006', '2006', 'Fundación', '2006'),
      f('Production since', 'بدء الإنتاج', '2010', '2010', 'Producción desde', '2010'),
      f('Workforce', 'القوى العاملة', '300+', '+300', 'Plantilla', '300+'),
    ],
    photo: 'royal-elminya',
    logo: '/iti/logos/royal-elminya.png',
    url: 'https://www.royalcement.com',
  },
  {
    id: 'cleopatra',
    market: 'egypt',
    name: 'Cleopatra Cement',
    monogram: 'CLC',
    city: { en: 'Samalout, El Minya', ar: 'سمالوط، المنيا', es: 'Samalout, El Minya' },
    hub: 'El Minya',
    coords: [28.31, 30.71],
    sector: 'cement-plants',
    status: 'operational',
    kind: { en: 'White Cement Plant', ar: 'مصنع أسمنت أبيض', es: 'Planta de cemento blanco' },
    milestone: { en: 'Operational since 1989', ar: 'يعمل منذ 1989', es: 'En operación desde 1989' },
    headline: { en: 'A legacy of white cement since 1989', ar: 'إرثٌ في الأسمنت الأبيض منذ 1989', es: 'Un legado de cemento blanco desde 1989' },
    about: {
      en: 'White cement made in Samalout, El Minya, since 1989. Its high-strength CEM I 52.5N is backed by a verified Environmental Product Declaration.',
      ar: 'أسمنت أبيض يُصنَّع في سمالوط بالمنيا منذ 1989. وأسمنتها عالي المقاومة CEM I 52.5N مدعوم بإقرار بيئي موثّق للمنتج (EPD).',
      es: 'Cemento blanco fabricado en Samalout, El Minya, desde 1989. Su CEM I 52,5N de alta resistencia está respaldado por una Declaración Ambiental de Producto verificada.',
    },
    facts: [
      f('Cement capacity', 'طاقة الأسمنت', '420,000 t / year', '420 ألف طن سنويًا', 'Capacidad de cemento', '420.000 t / año'),
      f('Presence', 'الحضور الدولي', '20+ countries', 'أكثر من 20 دولة', 'Presencia', 'Más de 20 países'),
      f('Clinker capacity', 'طاقة الكلنكر', '300,000 t / year', '300 ألف طن سنويًا', 'Capacidad de clínker', '300.000 t / año'),
      f('Flagship product', 'المنتج الرئيسي', 'CEM I 52.5N white', 'CEM I 52.5N أبيض', 'Producto insignia', 'CEM I 52,5N blanco'),
    ],
    photo: 'cleopatra',
    logo: '/iti/logos/cleopatra.png',
    url: 'https://cleopatracement.com',
  },
  {
    id: 'cyprometal',
    market: 'egypt',
    name: 'Cyprometal Industries',
    monogram: 'CYP',
    city: { en: 'El Minya', ar: 'المنيا', es: 'El Minya' },
    hub: 'El Minya',
    coords: [27.84, 30.62],
    sector: 'metals',
    status: 'construction',
    kind: { en: 'Zinc Refining — SHG Zinc', ar: 'تكرير الزنك عالي الجودة', es: 'Refinación de zinc — Zinc SHG' },
    milestone: { en: 'Completion Q4 2026', ar: 'الاكتمال: الربع الرابع 2026', es: 'Finalización en el T4 de 2026' },
    investment: '$200M',
    headline: { en: 'Advancing Egypt’s non-ferrous metals industry', ar: 'نرتقي بصناعة المعادن غير الحديدية في مصر', es: 'Impulsando la industria egipcia de metales no ferrosos' },
    about: {
      en: 'Refining primary and secondary raw materials into Special High Grade zinc to London Metal Exchange standards, with enclosed, low-waste hybrid technology.',
      ar: 'تكرير الخامات الأولية والثانوية إلى زنك عالي الجودة (SHG) وفق معايير بورصة لندن للمعادن، بتقنية هجينة مغلقة تقلّل المخلفات.',
      es: 'Refinación de materias primas primarias y secundarias para obtener zinc Special High Grade conforme a los estándares de la Bolsa de Metales de Londres, con tecnología híbrida cerrada y de bajos residuos.',
    },
    facts: [
      f('Phase one', 'المرحلة الأولى', '50,000 t / year', '50 ألف طن سنويًا', 'Primera fase', '50.000 t / año'),
      f('Planned', 'الطاقة المخططة', '100,000 t / year', '100 ألف طن سنويًا', 'Previsto', '100.000 t / año'),
      f('Established', 'التأسيس', '2021', '2021', 'Fundación', '2021'),
      f('Roadmap', 'خطة التوسّع', 'Copper, lead, rare earths', 'النحاس والرصاص والعناصر الأرضية النادرة', 'Hoja de ruta', 'Cobre, plomo, tierras raras'),
    ],
    photo: 'cyprometal',
    illustrative: true,
    logo: '/iti/logos/cyprometal.png',
    url: 'https://cyprometalindustries.com',
  },
  {
    id: 'bmic',
    market: 'egypt',
    name: 'BMIC',
    monogram: 'BMIC',
    city: { en: 'Assiut', ar: 'أسيوط', es: 'Assiut' },
    coords: [27.18, 31.18],
    sector: 'cement-plants',
    status: 'operational',
    kind: { en: 'Grey Portland Cement Plant', ar: 'مصنع أسمنت بورتلاندي رمادي', es: 'Planta de cemento Portland gris' },
    milestone: { en: 'Producing since 2012', ar: 'ينتج منذ 2012', es: 'Produciendo desde 2012' },
    headline: { en: 'Strengthening construction in Upper Egypt', ar: 'نعزّز قطاع البناء في صعيد مصر', es: 'Fortaleciendo la construcción en el Alto Egipto' },
    about: {
      en: 'Building Materials Industry Company brought modern cement manufacturing to Upper Egypt. Its Al Tameer brand supplies housing, commercial and national projects.',
      ar: 'جلبت شركة صناعات مواد البناء صناعة الأسمنت الحديثة إلى صعيد مصر، وتورّد علامتها «التعمير» للمشروعات السكنية والتجارية والقومية.',
      es: 'Building Materials Industry Company llevó la fabricación moderna de cemento al Alto Egipto. Su marca Al Tameer abastece proyectos residenciales, comerciales y nacionales.',
    },
    facts: [
      f('Annual capacity', 'الطاقة السنوية', '1.5 million tonnes', '1.5 مليون طن', 'Capacidad anual', '1,5 millones de toneladas'),
      f('Established', 'التأسيس', '2007', '2007', 'Fundación', '2007'),
      f('Founding investment', 'الاستثمار التأسيسي', 'EGP 2 billion+', 'أكثر من ملياري جنيه', 'Inversión fundacional', 'Más de 2.000 millones EGP'),
      f('Brand', 'العلامة التجارية', 'Al Tameer', 'التعمير', 'Marca', 'Al Tameer'),
    ],
    photo: 'bmic',
    logo: '/iti/logos/bmic.png',
    url: 'https://bmicement.com',
  },

  /* ---------------- United States ---------------- */
  {
    id: 'sesco-houston',
    market: 'usa',
    name: 'SESCO Cement',
    parent: 'Houston Terminal',
    monogram: 'SES',
    city: { en: 'Houston, Texas', ar: 'هيوستن، تكساس', es: 'Houston, Texas' },
    coords: [29.73, -95.05],
    sector: 'cement-terminals',
    status: 'operational',
    kind: { en: 'Port Cement Terminal', ar: 'محطة أسمنت بحرية', es: 'Terminal portuaria de cemento' },
    milestone: { en: 'Operational', ar: 'قيد التشغيل', es: 'En operación' },
    headline: { en: 'Connecting cement to global markets', ar: 'نربط الأسمنت بالأسواق العالمية', es: 'Conectando el cemento con los mercados globales' },
    about: {
      en: 'The largest privately held port cement terminal in the world: direct port access, advanced vessel unloading, bulk storage, automated packing and rail.',
      ar: 'أكبر محطة أسمنت بحرية مملوكة للقطاع الخاص في العالم: وصول مباشر إلى الميناء، وتفريغ متقدم للسفن، وتخزين سائب، وتعبئة آلية، وربط بالسكك الحديدية.',
      es: 'La mayor terminal portuaria de cemento de propiedad privada del mundo: acceso directo al puerto, descarga avanzada de buques, almacenamiento a granel, ensacado automatizado y ferrocarril.',
    },
    facts: [
      f('Houston storage', 'سعة هيوستن', '250,000 tonnes', '250 ألف طن', 'Almacenamiento en Houston', '250.000 toneladas'),
      f('Network storage', 'سعة الشبكة', '≈350,000 tonnes', 'نحو 350 ألف طن', 'Almacenamiento de la red', '≈350.000 toneladas'),
      f('Established', 'التأسيس', '2014', '2014', 'Fundación', '2014'),
      f('Connectivity', 'الربط', 'Deep-water berth · rail', 'رصيف بحري · سكك حديدية', 'Conectividad', 'Muelle de aguas profundas · ferrocarril'),
    ],
    photo: 'sesco-houston',
    logo: '/iti/logos/sesco.png',
    url: 'https://sescocement.com',
  },
  {
    id: 'sesco-tampa',
    market: 'usa',
    name: 'SESCO Cement',
    parent: 'Tampa Terminal',
    monogram: 'SES',
    city: { en: 'Tampa, Florida', ar: 'تامبا، فلوريدا', es: 'Tampa, Florida' },
    coords: [27.9, -82.44],
    sector: 'cement-terminals',
    status: 'construction',
    kind: { en: 'Port Cement Terminal', ar: 'محطة أسمنت بحرية', es: 'Terminal portuaria de cemento' },
    milestone: { en: 'Operational mid-year', ar: 'التشغيل: منتصف العام', es: 'En operación a mediados de año' },
    about: {
      en: 'Positioned to become the second largest cement terminal globally, SESCO’s Tampa terminal adds 100,000 tonnes of storage and strengthens the network across the U.S. Southeast.',
      ar: 'في طريقها لتصبح ثاني أكبر محطة أسمنت في العالم، تضيف محطة SESCO في تامبا سعة تخزين تبلغ 100 ألف طن، وتعزّز الشبكة على امتداد الجنوب الشرقي للولايات المتحدة.',
      es: 'Llamada a ser la segunda mayor terminal de cemento del mundo, la terminal de SESCO en Tampa suma 100.000 toneladas de almacenamiento y refuerza la red en el sureste de Estados Unidos.',
    },
    facts: [
      f('Tampa storage', 'سعة تامبا', '100,000 tonnes', '100 ألف طن', 'Almacenamiento en Tampa', '100.000 toneladas'),
      f('Coast', 'الساحل', 'Florida Gulf Coast', 'ساحل خليج فلوريدا', 'Costa', 'Costa del Golfo de Florida'),
    ],
    photo: 'sesco-tampa',
    logo: '/iti/logos/sesco.png',
    url: 'https://sescocement.com',
  },

  /* ---------------- Europe ---------------- */
  {
    id: 'royal-eu',
    market: 'europe',
    name: 'Royal Cement EU',
    monogram: 'RCE',
    city: { en: 'Pszczółki, Poland', ar: 'بشتشوكي، بولندا', es: 'Pszczółki, Polonia' },
    hub: 'Gdansk',
    coords: [54.17, 18.7],
    sector: 'cement-terminals',
    status: 'operational',
    kind: { en: 'White Cement Distribution', ar: 'توزيع الأسمنت الأبيض', es: 'Distribución de cemento blanco' },
    milestone: { en: 'Operational', ar: 'قيد التشغيل', es: 'En operación' },
    headline: { en: 'Bringing Egyptian white cement to Europe', ar: 'نحمل الأسمنت الأبيض المصري إلى أوروبا', es: 'Llevando el cemento blanco egipcio a Europa' },
    about: {
      en: 'The European commercial representative of Royal El Minya Cement: from Poland it supports product availability, documentation and market access across Europe.',
      ar: 'الممثل التجاري الأوروبي لأسمنت المنيا رويال: تدعم من بولندا توافر المنتجات والوثائق التنظيمية والنفاذ إلى الأسواق في أنحاء أوروبا.',
      es: 'El representante comercial europeo de Royal El Minya Cement: desde Polonia respalda la disponibilidad del producto, la documentación y el acceso al mercado en toda Europa.',
    },
    facts: [
      f('Manufacturing base', 'قاعدة التصنيع', 'El Minya, Egypt', 'المنيا، مصر', 'Base de fabricación', 'El Minya, Egipto'),
      f('Market focus', 'السوق المستهدف', 'European Union', 'الاتحاد الأوروبي', 'Mercado objetivo', 'Unión Europea'),
      f('Parent manufacturer', 'الشركة المصنّعة', 'Royal El Minya Cement', 'أسمنت المنيا رويال', 'Fabricante matriz', 'Royal El Minya Cement'),
    ],
    photo: 'royal-elminya',
    logo: '/iti/logos/royal-elminya.png',
    url: 'https://www.royalcement.eu',
  },
  {
    id: 'eu-gdansk',
    market: 'europe',
    name: 'Gdańsk Terminal',
    parent: 'Royal Cement EU',
    monogram: 'GDN',
    city: { en: 'Gdańsk, Poland', ar: 'غدانسك، بولندا', es: 'Gdańsk, Polonia' },
    hub: 'Gdansk',
    coords: [54.39, 18.66],
    sector: 'cement-terminals',
    status: 'operational',
    kind: { en: 'Cement Terminal', ar: 'محطة أسمنت', es: 'Terminal de cemento' },
    milestone: { en: 'Operational', ar: 'قيد التشغيل', es: 'En operación' },
    about: {
      en: 'A Royal Cement EU terminal in Gdańsk, Poland, supporting the availability of Royal El Minya white cement in European markets.',
      ar: 'محطة تابعة لـ Royal Cement EU في غدانسك ببولندا، تدعم توافر الأسمنت الأبيض من رويال المنيا في الأسواق الأوروبية.',
      es: 'Una terminal de Royal Cement EU en Gdańsk, Polonia, que respalda la disponibilidad del cemento blanco de Royal El Minya en los mercados europeos.',
    },
    facts: [
      f('Product', 'المنتج', 'White cement', 'أسمنت أبيض', 'Producto', 'Cemento blanco'),
      f('Serves', 'يخدم', 'European markets', 'الأسواق الأوروبية', 'Abastece a', 'Mercados europeos'),
    ],
    photo: 'eu-gdansk',
    logo: '/iti/logos/royal-elminya.png',
    url: 'https://www.royalcement.eu',
  },
  {
    id: 'eu-benelux',
    market: 'europe',
    name: 'Benelux Terminal',
    parent: 'Royal Cement EU',
    monogram: 'BNL',
    city: { en: 'Netherlands', ar: 'هولندا', es: 'Países Bajos' },
    coords: [51.92, 4.4],
    sector: 'cement-terminals',
    status: 'operational',
    kind: { en: 'Cement Terminal', ar: 'محطة أسمنت', es: 'Terminal de cemento' },
    milestone: { en: 'Operational', ar: 'قيد التشغيل', es: 'En operación' },
    about: {
      en: 'A Royal Cement EU terminal in the Netherlands, serving the Benelux markets with Royal El Minya white cement.',
      ar: 'محطة تابعة لـ Royal Cement EU في هولندا، تخدم أسواق البنلوكس بالأسمنت الأبيض من رويال المنيا.',
      es: 'Una terminal de Royal Cement EU en los Países Bajos, que abastece a los mercados del Benelux con cemento blanco de Royal El Minya.',
    },
    facts: [
      f('Product', 'المنتج', 'White cement', 'أسمنت أبيض', 'Producto', 'Cemento blanco'),
      f('Serves', 'يخدم', 'Benelux markets', 'أسواق البنلوكس', 'Abastece a', 'Mercados del Benelux'),
    ],
    photo: 'eu-benelux',
    logo: '/iti/logos/royal-elminya.png',
    url: 'https://www.royalcement.eu',
  },
  {
    id: 'eu-ravenna',
    market: 'europe',
    name: 'Ravenna Terminal',
    parent: 'Royal Cement EU',
    monogram: 'RAV',
    city: { en: 'Ravenna, Italy', ar: 'رافينا، إيطاليا', es: 'Rávena, Italia' },
    coords: [44.46, 12.26],
    sector: 'cement-terminals',
    status: 'operational',
    kind: { en: 'Cement Terminal', ar: 'محطة أسمنت', es: 'Terminal de cemento' },
    milestone: { en: 'Operational', ar: 'قيد التشغيل', es: 'En operación' },
    about: {
      en: 'A Royal Cement EU terminal in Ravenna, Italy, supporting the availability of Royal El Minya white cement in southern Europe.',
      ar: 'محطة تابعة لـ Royal Cement EU في رافينا بإيطاليا، تدعم توافر الأسمنت الأبيض من رويال المنيا في جنوب أوروبا.',
      es: 'Una terminal de Royal Cement EU en Rávena, Italia, que respalda la disponibilidad del cemento blanco de Royal El Minya en el sur de Europa.',
    },
    facts: [
      f('Product', 'المنتج', 'White cement', 'أسمنت أبيض', 'Producto', 'Cemento blanco'),
      f('Serves', 'يخدم', 'Southern Europe', 'جنوب أوروبا', 'Abastece a', 'Sur de Europa'),
    ],
    photo: 'eu-ravenna',
    logo: '/iti/logos/royal-elminya.png',
    url: 'https://www.royalcement.eu',
  },
]

/** City labels on the zoomed maps — `at` is the city point [lat, lng]; offsets are applied by the map */
export const CITY_LABELS: { market: PlantMarket; name: L; at: [number, number] }[] = [
  { market: 'egypt', name: { en: 'Alexandria', ar: 'الإسكندرية', es: 'Alejandría' }, at: [31.12, 29.88] },
  { market: 'egypt', name: { en: 'El Minya', ar: 'المنيا', es: 'El Minya' }, at: [28.1, 30.75] },
  { market: 'egypt', name: { en: 'Assiut', ar: 'أسيوط', es: 'Assiut' }, at: [27.18, 31.18] },
  { market: 'usa', name: { en: 'Houston', ar: 'هيوستن', es: 'Houston' }, at: [29.73, -95.05] },
  { market: 'usa', name: { en: 'Tampa', ar: 'تامبا', es: 'Tampa' }, at: [27.9, -82.44] },
  { market: 'europe', name: { en: 'Gdańsk', ar: 'غدانسك', es: 'Gdańsk' }, at: [54.3, 18.68] },
  { market: 'europe', name: { en: 'Ravenna', ar: 'رافينا', es: 'Rávena' }, at: [44.46, 12.26] },
  { market: 'europe', name: { en: 'Netherlands', ar: 'هولندا', es: 'Países Bajos' }, at: [51.92, 4.4] },
]

/**
 * Export & distribution lanes drawn on the globe — all from the Word profiles:
 * European Co. exports from Al Dekheila; Royal El Minya distributes directly in the
 * United States, Poland, Saudi Arabia and South Korea; Royal Cement EU terminals in PL / IT / NL.
 */
export const LANE_ORIGIN: [number, number] = [31.13, 29.8]
export const LANES: { id: string; to: [number, number]; label?: L }[] = [
  { id: 'houston', to: [29.73, -95.05] },
  { id: 'tampa', to: [27.9, -82.44] },
  { id: 'gdansk', to: [54.39, 18.66] },
  { id: 'ravenna', to: [44.46, 12.26] },
  { id: 'benelux', to: [51.92, 4.4] },
  { id: 'saudi', to: [24, 45] },
  { id: 'korea', to: [36.3, 127.9], label: { en: 'South Korea', ar: 'كوريا الجنوبية', es: 'Corea del Sur' } },
]

/* ------------------------------------------------------------------ */
/* Group businesses — company-level view, grouped as in the Word file  */
/* ------------------------------------------------------------------ */

export interface Business {
  id: string
  name: string
  location: L
  headline: L
  logo?: string
  monogram: string
  /** The map site this company opens */
  asset: string
}

export const BUSINESS_GROUPS: { id: string; title: L; items: Business[] }[] = [
  {
    id: 'grey',
    title: { en: 'Grey Cement', ar: 'الأسمنت الرمادي', es: 'Cemento gris' },
    items: [
      {
        id: 'amreyah',
        name: 'Amreyah Cement',
        location: { en: 'Alexandria, Egypt', ar: 'الإسكندرية، مصر', es: 'Alejandría, Egipto' },
        headline: { en: 'Building on a legacy since 1987', ar: 'نبني على إرثٍ منذ 1987', es: 'Construyendo sobre un legado desde 1987' },
        logo: '/iti/logos/amreyah.png',
        monogram: 'AMR',
        asset: 'amreyah',
      },
      {
        id: 'bmic',
        name: 'BMIC',
        location: { en: 'Assiut, Egypt', ar: 'أسيوط، مصر', es: 'Assiut, Egipto' },
        headline: { en: 'Strengthening construction in Upper Egypt', ar: 'نعزّز قطاع البناء في صعيد مصر', es: 'Fortaleciendo la construcción en el Alto Egipto' },
        logo: '/iti/logos/bmic.png',
        monogram: 'BMIC',
        asset: 'bmic',
      },
    ],
  },
  {
    id: 'white',
    title: { en: 'White Cement', ar: 'الأسمنت الأبيض', es: 'Cemento blanco' },
    items: [
      {
        id: 'royal-elminya',
        name: 'Royal El Minya Cement',
        location: { en: 'El Minya, Egypt', ar: 'المنيا، مصر', es: 'El Minya, Egipto' },
        headline: { en: 'White cement. Global reach.', ar: 'أسمنت أبيض. وصول عالمي.', es: 'Cemento blanco. Alcance global.' },
        logo: '/iti/logos/royal-elminya.png',
        monogram: 'REC',
        asset: 'royal-elminya',
      },
      {
        id: 'cleopatra',
        name: 'Cleopatra Cement',
        location: { en: 'Samalout, El Minya, Egypt', ar: 'سمالوط، المنيا، مصر', es: 'Samalout, El Minya, Egipto' },
        headline: { en: 'A legacy of white cement since 1989', ar: 'إرثٌ في الأسمنت الأبيض منذ 1989', es: 'Un legado de cemento blanco desde 1989' },
        logo: '/iti/logos/cleopatra.png',
        monogram: 'CLC',
        asset: 'cleopatra',
      },
    ],
  },
  {
    id: 'industrial',
    title: { en: 'Other Industrial Sectors', ar: 'قطاعات صناعية أخرى', es: 'Otros sectores industriales' },
    items: [
      {
        id: 'cyprometal',
        name: 'Cyprometal Industries',
        location: { en: 'El Minya, Egypt', ar: 'المنيا، مصر', es: 'El Minya, Egipto' },
        headline: { en: 'Advancing Egypt’s non-ferrous metals industry', ar: 'نرتقي بصناعة المعادن غير الحديدية في مصر', es: 'Impulsando la industria egipcia de metales no ferrosos' },
        logo: '/iti/logos/cyprometal.png',
        monogram: 'CYP',
        asset: 'cyprometal',
      },
      {
        id: 'ventura',
        name: 'Ventura Cables',
        location: { en: 'Alexandria, Egypt', ar: 'الإسكندرية، مصر', es: 'Alejandría, Egipto' },
        headline: { en: 'Connecting power to progress', ar: 'نوصل الطاقة بالتقدّم', es: 'Conectando la energía con el progreso' },
        logo: '/iti/logos/ventura.png',
        monogram: 'VEN',
        asset: 'ventura',
      },
    ],
  },
  {
    id: 'terminals',
    title: { en: 'Cement Terminals', ar: 'محطات الأسمنت', es: 'Terminales de cemento' },
    items: [
      {
        id: 'european',
        name: 'European Co.',
        location: { en: 'Al Dekheila Port, Egypt', ar: 'ميناء الدخيلة، مصر', es: 'Puerto de Al Dekheila, Egipto' },
        headline: { en: 'Connecting cement to global markets', ar: 'نربط الأسمنت بالأسواق العالمية', es: 'Conectando el cemento con los mercados globales' },
        // white background keyed out (colour-to-alpha) so the mark sits on Mist Gray
        logo: '/iti/logos/european-clear.png',
        monogram: 'EUR',
        asset: 'european',
      },
      {
        id: 'sesco',
        name: 'SESCO Cement',
        location: { en: 'Houston · Tampa, USA', ar: 'هيوستن · تامبا، الولايات المتحدة', es: 'Houston · Tampa, EE. UU.' },
        headline: { en: 'Cement import, terminals and distribution', ar: 'استيراد الأسمنت ومحطاته وتوزيعه', es: 'Importación, terminales y distribución de cemento' },
        // white background keyed out (colour-to-alpha) so the mark sits on Mist Gray
        logo: '/iti/logos/sesco-clear.png',
        monogram: 'SES',
        asset: 'sesco-houston',
      },
      {
        id: 'royal-eu',
        name: 'Royal Cement EU',
        location: { en: 'Pszczółki, Poland', ar: 'بشتشوكي، بولندا', es: 'Pszczółki, Polonia' },
        headline: { en: 'Bringing Egyptian white cement to Europe', ar: 'نحمل الأسمنت الأبيض المصري إلى أوروبا', es: 'Llevando el cemento blanco egipcio a Europa' },
        logo: '/iti/logos/royal-elminya.png',
        monogram: 'RCE',
        asset: 'royal-eu',
      },
    ],
  },
]

/* ------------------------------------------------------------------ */
/* Page copy                                                           */
/* ------------------------------------------------------------------ */

export const COPY = {
  meta: {
    title: { en: 'ITI Group — Building Industries That Move The World', ar: 'مجموعة ITI — نبني صناعات تُحرّك العالم', es: 'ITI Group — Construimos industrias que mueven el mundo' },
  },
  nav: {
    /** About Us covers three sections of the page: About, Vision & Mission and the Core Values */
    about: { en: 'About Us', ar: 'من نحن', es: 'Sobre nosotros' },
    businesses: { en: 'Our Businesses', ar: 'شركاتنا', es: 'Nuestros negocios' },
    footprint: { en: 'Global Footprint', ar: 'حضورنا العالمي', es: 'Presencia global' },
    contact: { en: 'Contact Us', ar: 'تواصل معنا', es: 'Contacto' },
    language: { en: 'Language', ar: 'اللغة', es: 'Idioma' },
    menu: { en: 'Menu', ar: 'القائمة', es: 'Menú' },
    close: { en: 'Close', ar: 'إغلاق', es: 'Cerrar' },
  },
  hero: {
    eyebrow: { en: 'Built for Global Growth', ar: 'مبنيّة للنمو العالمي', es: 'Hechos para el crecimiento global' },
    title: { en: 'Building industries that move the world', ar: 'نبني صناعات تُحرّك العالم', es: 'Construimos industrias que mueven el mundo' },
    lead: {
      en: 'A global industrial platform driving strategic investments across infrastructure, building materials, mining, and non-ferrous metals.',
      ar: 'منصة صناعية عالمية تقود استثمارات استراتيجية في البنية التحتية ومواد البناء والتعدين والمعادن غير الحديدية.',
      es: 'Una plataforma industrial global que impulsa inversiones estratégicas en infraestructuras, materiales de construcción, minería y metales no ferrosos.',
    },
    ctaPrimary: { en: 'Explore our footprint', ar: 'اكتشف حضورنا العالمي', es: 'Explore nuestra presencia' },
    ctaSecondary: { en: 'About ITI Group', ar: 'تعرّف على المجموعة', es: 'Sobre ITI Group' },
    scroll: { en: 'Scroll', ar: 'مرّر', es: 'Desplácese' },
    /** Background slider — real Group sites only (photos from the Neusoft brand pack), Egypt and the U.S. alternating */
    slides: [
      { photo: 'hero', pos: '62% 50%', caption: { en: 'Royal El Minya Cement · El Minya, Egypt', ar: 'أسمنت المنيا رويال · المنيا، مصر', es: 'Royal El Minya Cement · El Minya, Egipto' } },
      { photo: 'sesco-houston', pos: '50% 55%', caption: { en: 'SESCO Cement · Houston, Texas', ar: 'SESCO للأسمنت · هيوستن، تكساس', es: 'SESCO Cement · Houston, Texas' } },
      { photo: 'amreyah-aerial', pos: '50% 60%', caption: { en: 'Amreyah Cement · Alexandria, Egypt', ar: 'أسمنت العامرية · الإسكندرية، مصر', es: 'Amreyah Cement · Alejandría, Egipto' } },
      { photo: 'sesco-tampa', pos: '55% 55%', caption: { en: 'SESCO Cement · Tampa, Florida', ar: 'SESCO للأسمنت · تامبا، فلوريدا', es: 'SESCO Cement · Tampa, Florida' } },
      { photo: 'cleopatra', pos: '50% 50%', caption: { en: 'Cleopatra Cement · Samalout, El Minya', ar: 'أسمنت كليوباترا · سمالوط، المنيا', es: 'Cleopatra Cement · Samalout, El Minya' } },
      { photo: 'bmic', pos: '60% 50%', caption: { en: 'BMIC · Assiut, Egypt', ar: 'BMIC · أسيوط، مصر', es: 'BMIC · Assiut, Egipto' } },
    ] as { photo: string; pos: string; caption: L }[],
  },
  about: {
    eyebrow: { en: 'About Us', ar: 'من نحن', es: 'Sobre nosotros' },
    /** a newline marks the display line break; the last words carry the copper accent */
    title: { en: 'An integrated industrial group\nwith a lasting legacy.', ar: 'مجموعة صناعية متكاملة\nذات إرثٍ راسخ.', es: 'Un grupo industrial integrado\ncon un legado duradero.' },
    /** **double asterisks** set a phrase in navy semibold: the Group's three defining traits, read inside the paragraph */
    lead: {
      en: 'Rooted in Egypt and operating across North America, Europe and the Middle East, ITI Group brings **infrastructure, building materials, mining and non-ferrous metals** under one Group — runs the **value chain end to end**, from production to storage, logistics and distribution — and invests for **long-term value**.',
      ar: 'انطلاقًا من مصر، وبعمليات في أمريكا الشمالية وأوروبا والشرق الأوسط، تجمع مجموعة ITI **البنية التحتية ومواد البناء والتعدين والمعادن غير الحديدية** تحت مظلة واحدة، وتدير **سلسلة القيمة من بدايتها إلى نهايتها** من الإنتاج إلى التخزين والخدمات اللوجستية والتوزيع، وتستثمر من أجل **قيمة تدوم على المدى الطويل**.',
      es: 'Con raíces en Egipto y operaciones en Norteamérica, Europa y Oriente Medio, ITI Group reúne **infraestructuras, materiales de construcción, minería y metales no ferrosos** en un solo Grupo, gestiona la **cadena de valor de principio a fin**, desde la producción hasta el almacenamiento, la logística y la distribución, e invierte para generar **valor a largo plazo**.',
    },
  },
  /** Group figures — a snapshot strip in About */
  stats: [
    { value: 50, prefix: '', suffix: '+', label: { en: 'Years of Experience', ar: 'عامًا من الخبرة', es: 'Años de experiencia' } },
    { value: 2, prefix: '$', suffix: 'B+', label: { en: 'Annual Revenue', ar: 'إيرادات سنوية', es: 'Ingresos anuales' } },
    { value: 8500, prefix: '', suffix: '', label: { en: 'Employees', ar: 'موظف', es: 'Empleados' } },
    { value: 5, prefix: '', suffix: '', label: { en: 'Continents of Operations', ar: 'قارات نعمل فيها', es: 'Continentes con operaciones' } },
    { value: 40, prefix: '', suffix: 'M', label: { en: 'Tons of Materials Handled', ar: 'طن من المواد المُتداولة', es: 'Toneladas de materiales gestionadas' } },
  ] as { value: number; prefix: string; suffix: string; label: L }[],
  /** Vision & Mission — today's mission, tomorrow's vision. Statements are the official ones, split into headline + supporting line */
  purpose: {
    eyebrow: { en: 'Our Purpose', ar: 'غايتنا', es: 'Nuestro propósito' },
    /** a newline marks the display line break; the second line carries the copper accent */
    title: { en: 'What We Do &\nWhere We’re Going', ar: 'ما نفعله\nوإلى أين نتجه', es: 'Qué hacemos y\nhacia dónde vamos' },
    lead: { en: 'A clear mission for today and a bold vision for tomorrow.', ar: 'رسالة واضحة لليوم، ورؤية طموحة للغد.', es: 'Una misión clara para hoy y una visión audaz para mañana.' },
  },
  mission: {
    eyebrow: { en: 'Our Mission', ar: 'رسالتنا', es: 'Nuestra misión' },
    short: { en: 'Mission', ar: 'الرسالة', es: 'Misión' },
    /** the phrase the Manifesto version sets in copper — must appear verbatim in the headline */
    accent: { en: 'world-class', ar: 'بمستوى عالمي', es: 'de clase mundial' },
    headline: { en: 'We build and operate world-class industrial businesses.', ar: 'نبني ونُدير أعمالًا صناعية بمستوى عالمي.', es: 'Construimos y operamos negocios industriales de clase mundial.' },
    body: {
      en: 'Combining investment, expertise and integrated supply chains to create sustainable long-term value.',
      ar: 'نجمع فيها بين الاستثمار والخبرة وسلاسل الإمداد المتكاملة، لنصنع قيمة مستدامة على المدى الطويل.',
      es: 'Combinamos inversión, experiencia y cadenas de suministro integradas para crear valor sostenible a largo plazo.',
    },
  },
  vision: {
    eyebrow: { en: 'Our Vision', ar: 'رؤيتنا', es: 'Nuestra visión' },
    short: { en: 'Vision', ar: 'الرؤية', es: 'Visión' },
    accent: { en: 'global force', ar: 'قوة عالمية', es: 'fuerza global' },
    headline: { en: 'To be a global force in industrial investment.', ar: 'أن نكون قوة عالمية في الاستثمار الصناعي.', es: 'Ser una fuerza global en la inversión industrial.' },
    body: {
      en: 'Building businesses that shape markets, connect industries, and create lasting value.',
      ar: 'نبني أعمالًا تُشكّل الأسواق، وتربط الصناعات، وتصنع قيمة تدوم.',
      es: 'Construimos negocios que dan forma a los mercados, conectan industrias y crean valor duradero.',
    },
  },
  values: {
    eyebrow: { en: 'Our Core Values', ar: 'قيمنا الأساسية', es: 'Nuestros valores' },
    title: { en: 'Six principles behind\nevery investment.', ar: 'ستة مبادئ وراء\nكل استثمار.', es: 'Seis principios detrás\nde cada inversión.' },
    lead: {
      en: 'The values that guide our decisions and shape how we build, operate, and grow our businesses.',
      ar: 'القيم التي توجّه قراراتنا، وتشكّل طريقتنا في بناء أعمالنا وتشغيلها وتنميتها.',
      es: 'Los valores que guían nuestras decisiones y definen cómo construimos, operamos y hacemos crecer nuestros negocios.',
    },
    items: [
      {
        id: 'integrity',
        title: { en: 'Integrity', ar: 'النزاهة', es: 'Integridad' },
        body: { en: 'We build trust through accountability, transparency, and doing what is right.', ar: 'نبني الثقة بالمساءلة والشفافية وفعل ما هو صواب.', es: 'Generamos confianza con responsabilidad, transparencia y haciendo lo correcto.' },
      },
      {
        id: 'excellence',
        title: { en: 'Excellence', ar: 'التميّز', es: 'Excelencia' },
        body: { en: 'We set high standards, challenge performance, and continuously improve.', ar: 'نضع معايير عالية، ونرتقي بالأداء، ونتطوّر باستمرار.', es: 'Fijamos estándares altos, nos exigimos en el desempeño y mejoramos de forma continua.' },
      },
      {
        id: 'integration',
        title: { en: 'Integration', ar: 'التكامل', es: 'Integración' },
        body: { en: 'We connect businesses, capabilities, and supply chains to create greater value.', ar: 'نربط الأعمال والقدرات وسلاسل الإمداد لنصنع قيمة أكبر.', es: 'Conectamos negocios, capacidades y cadenas de suministro para crear más valor.' },
      },
      {
        id: 'innovation',
        title: { en: 'Innovation', ar: 'الابتكار', es: 'Innovación' },
        body: { en: 'We challenge convention, embrace new ideas, and build better ways to operate and grow.', ar: 'نتحدّى المألوف، ونتبنّى الأفكار الجديدة، ونبتكر طرقًا أفضل للعمل والنمو.', es: 'Cuestionamos lo establecido, adoptamos nuevas ideas y construimos mejores formas de operar y crecer.' },
      },
      {
        id: 'sustainability',
        title: { en: 'Sustainability', ar: 'الاستدامة', es: 'Sostenibilidad' },
        body: {
          en: 'We build responsibly, creating long-term value for our businesses, people, communities, and environment.',
          ar: 'نبني بمسؤولية، ونصنع قيمة طويلة الأمد لأعمالنا وموظفينا ومجتمعاتنا وبيئتنا.',
          es: 'Construimos con responsabilidad, creando valor a largo plazo para nuestros negocios, nuestra gente, las comunidades y el medio ambiente.',
        },
      },
      {
        id: 'value-creation',
        title: { en: 'Value Creation', ar: 'صناعة القيمة', es: 'Creación de valor' },
        body: { en: 'We invest with discipline, execute with purpose, and create enduring value.', ar: 'نستثمر بانضباط، وننفّذ بهدف، ونصنع قيمة تدوم.', es: 'Invertimos con disciplina, ejecutamos con propósito y creamos valor perdurable.' },
      },
    ] as { id: string; title: L; body: L }[],
  },
  businesses: {
    eyebrow: { en: 'Our Businesses', ar: 'شركاتنا', es: 'Nuestros negocios' },
    title: { en: 'Independent strengths.\nOne integrated group.', ar: 'قوة كل شركة.\nمجموعة واحدة متكاملة.', es: 'Fortalezas independientes.\nUn grupo integrado.' },
    body: {
      en: 'From grey and white cement to non-ferrous metals and cement terminals, our businesses work together across the industrial value chain.',
      ar: 'من الأسمنت الرمادي والأبيض إلى المعادن غير الحديدية ومحطات الأسمنت، تعمل شركاتنا معًا على امتداد سلسلة القيمة الصناعية.',
      es: 'Del cemento gris y blanco a los metales no ferrosos y las terminales de cemento, nuestros negocios trabajan juntos a lo largo de la cadena de valor industrial.',
    },
    all: { en: 'All', ar: 'الكل', es: 'Todos' },
    filterLabel: { en: 'Filter by sector', ar: 'تصفية حسب القطاع', es: 'Filtrar por sector' },
    onMap: { en: 'View on the map', ar: 'اعرضها على الخريطة', es: 'Ver en el mapa' },
    explore: { en: 'Explore our Global Footprint', ar: 'استكشف حضورنا العالمي', es: 'Explore nuestra presencia global' },
  },
  footprint: {
    eyebrow: { en: 'Global Footprint', ar: 'حضورنا العالمي', es: 'Presencia global' },
    title: { en: 'Global Operations & Strategic Expansion', ar: 'العمليات العالمية والتوسّع الاستراتيجي', es: 'Operaciones globales y expansión estratégica' },
    body: {
      en: 'An integrated international logistics and production network supporting global cement, cementitious products and industrial supply chains.',
      ar: 'شبكة دولية متكاملة للإنتاج والخدمات اللوجستية، تدعم سلاسل إمداد الأسمنت والمنتجات الأسمنتية والصناعة حول العالم.',
      es: 'Una red internacional integrada de logística y producción al servicio de las cadenas de suministro globales de cemento, productos cementantes e industria.',
    },
    hint: { en: 'Hover a market to preview it, click to zoom in.', ar: 'مرّر على أي سوق لمعاينته، واضغط للتكبير.', es: 'Pase el cursor sobre un mercado para verlo; haga clic para acercarlo.' },
    hintTouch: { en: 'Tap a market to zoom in.', ar: 'اضغط على أي سوق للتكبير.', es: 'Toque un mercado para acercarlo.' },
    mapHintTouch: { en: 'Tap to explore', ar: 'اضغط للاستكشاف', es: 'Toque para explorar' },
    hintPlants: { en: 'Select a site to see its profile.', ar: 'اختر موقعًا لعرض نبذة عنه.', es: 'Seleccione un emplazamiento para ver su perfil.' },
    markets: { en: 'Markets', ar: 'الأسواق', es: 'Mercados' },
    sectors: { en: 'Sectors', ar: 'القطاعات', es: 'Sectores' },
    sectorsHint: {
      en: 'Pin colours on the map show each site’s sector.',
      ar: 'ألوان النقاط على الخريطة توضّح قطاع كل موقع.',
      es: 'El color de cada marcador indica el sector del emplazamiento.',
    },
    back: { en: 'Back to globe', ar: 'العودة إلى الكرة الأرضية', es: 'Volver al globo' },
    investment: { en: 'Total investment', ar: 'إجمالي الاستثمار', es: 'Inversión total' },
    sites: { en: 'sites', ar: 'مواقع', es: 'emplazamientos' },
    countries: { en: 'countries', ar: 'دول', es: 'países' },
    plants: { en: 'plants', ar: 'مصانع', es: 'plantas' },
    operational: { en: 'Operational', ar: 'قيد التشغيل', es: 'En operación' },
    construction: { en: 'Under construction', ar: 'قيد الإنشاء', es: 'En construcción' },
    visit: { en: 'Visit official website', ar: 'زيارة الموقع الرسمي', es: 'Visitar el sitio web oficial' },
    close: { en: 'Close', ar: 'إغلاق', es: 'Cerrar' },
    explore: { en: 'Explore sites', ar: 'استكشف المواقع', es: 'Explorar emplazamientos' },
    mapHint: { en: 'Hover to preview · Click to explore', ar: 'مرّر للمعاينة · اضغط للاستكشاف', es: 'Pase el cursor para ver · Haga clic para explorar' },
    dragHint: { en: 'Drag to turn the globe', ar: 'اسحب لتدوير الكرة الأرضية', es: 'Arrastre para girar el globo' },
    clickExplore: { en: 'Click to explore', ar: 'اضغط للاستكشاف', es: 'Haga clic para explorar' },
    clickProfile: { en: 'Click for profile', ar: 'اضغط لعرض النبذة', es: 'Haga clic para ver el perfil' },
    hq: { en: 'Head office · Barcelona', ar: 'المقر الرئيسي · برشلونة', es: 'Sede central · Barcelona' },
    sitesList: { en: 'Sites', ar: 'المواقع', es: 'Emplazamientos' },
    illustrative: { en: 'Illustrative image', ar: 'صورة توضيحية', es: 'Imagen ilustrativa' },
    hqRole: { en: 'ITI Group headquarters', ar: 'المقر الرئيسي لمجموعة ITI', es: 'Sede de ITI Group' },
    prev: { en: 'Previous site', ar: 'الموقع السابق', es: 'Emplazamiento anterior' },
    next: { en: 'Next site', ar: 'الموقع التالي', es: 'Emplazamiento siguiente' },
    facts: { en: 'Company facts', ar: 'حقائق عن الشركة', es: 'Datos de la empresa' },
    lanes: { en: 'Export & distribution lanes', ar: 'مسارات التصدير والتوزيع', es: 'Rutas de exportación y distribución' },
    hqLinks: { en: 'Head-office links', ar: 'روابط المقر الرئيسي', es: 'Conexiones con la sede' },
    layers: { en: 'Map layers', ar: 'طبقات الخريطة', es: 'Capas del mapa' },
    layersHint: { en: 'Hover to preview on the globe · click to keep it on', ar: 'مرّر للمعاينة على الكرة · اضغط لإبقائها ظاهرة', es: 'Pase el cursor para verla en el globo · haga clic para mantenerla' },
    layersHintTouch: { en: 'Tap a layer to show it on the globe', ar: 'اضغط على طبقة لعرضها على الكرة', es: 'Toque una capa para mostrarla en el globo' },
    distribution: { en: 'Royal El Minya direct distribution', ar: 'توزيع مباشر لأسمنت المنيا رويال', es: 'Distribución directa de Royal El Minya' },
    mapLabel: { en: 'Interactive globe of ITI Group operations', ar: 'كرة أرضية تفاعلية لعمليات مجموعة ITI', es: 'Globo interactivo de las operaciones de ITI Group' },
  },
  contact: {
    eyebrow: { en: 'Contact us', ar: 'تواصل معنا', es: 'Contacto' },
    title: { en: 'Let’s start a\nconversation.', ar: 'لنبدأ\nحوارًا.', es: 'Iniciemos una\nconversación.' },
    body: {
      en: 'Whether you’re exploring a partnership, a commercial opportunity, or have a general inquiry, our team is here to help.',
      ar: 'سواء كنت تستكشف شراكة أو فرصة تجارية أو لديك استفسار عام، فريقنا هنا لمساعدتك.',
      es: 'Tanto si está explorando una alianza o una oportunidad comercial como si tiene una consulta general, nuestro equipo está a su disposición.',
    },
    email: { en: 'Email', ar: 'البريد الإلكتروني', es: 'Correo electrónico' },
    website: { en: 'Website', ar: 'الموقع الإلكتروني', es: 'Sitio web' },
    office: { en: 'Head office', ar: 'المقر الرئيسي', es: 'Sede central' },
    address: { en: 'Rambla de Catalunya 18, Barcelona, Spain', ar: 'رامبلا دي كاتالونيا 18، برشلونة، إسبانيا', es: 'Rambla de Catalunya 18, Barcelona, España' },
    cta: { en: 'Write to us', ar: 'راسلنا', es: 'Escríbanos' },
    copy: { en: 'Copy email', ar: 'انسخ البريد', es: 'Copiar correo' },
    copied: { en: 'Copied', ar: 'تم النسخ', es: 'Copiado' },
    localTime: { en: 'Local time in Barcelona', ar: 'الوقت الآن في برشلونة', es: 'Hora local en Barcelona' },
    beacon: { en: 'Barcelona · Head office', ar: 'برشلونة · المقر الرئيسي', es: 'Barcelona · Sede central' },
    photoCaption: { en: 'SESCO Cement · Houston terminal', ar: 'SESCO للأسمنت · محطة هيوستن', es: 'SESCO Cement · Terminal de Houston' },
  },
  footer: {
    tagline: { en: 'Built for Global Growth', ar: 'مبنيّة للنمو العالمي', es: 'Hechos para el crecimiento global' },
    rights: { en: '© 2026 ITI Group. All rights reserved.', ar: '© 2026 مجموعة ITI. جميع الحقوق محفوظة.', es: '© 2026 ITI Group. Todos los derechos reservados.' },
    companies: { en: 'Group companies', ar: 'شركات المجموعة', es: 'Empresas del Grupo' },
    follow: { en: 'Follow us', ar: 'تابعونا', es: 'Síganos' },
    top: { en: 'Back to top', ar: 'العودة إلى الأعلى', es: 'Volver arriba' },
  },
}

export const CONTACT = {
  email: 'inquiries@iti-spain.com',
  website: 'www.iti-spain.com',
  websiteUrl: 'https://www.iti-spain.com',
}

/* ------------------------------------------------------------------ */
/* Contact form — inquiry routes drawn from what the Group actually    */
/* does: cement & SCM, SHG zinc, cables, port terminals, investment    */
/* ------------------------------------------------------------------ */

/** The Group's social channels, shown in the footer. The addresses have not been supplied yet (asked 2026-12-01):
 *  a channel without a `url` is drawn, but is not a link until its address is filled in here. */
export const SOCIAL: { id: 'linkedin' | 'facebook' | 'x' | 'instagram' | 'youtube'; label: string; url?: string }[] = [
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'x', label: 'X' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'youtube', label: 'YouTube' },
]

export type InquiryId = 'partnership' | 'procurement' | 'distribution' | 'general'

export interface InquiryField {
  id: string
  label: L
  options: L[]
  optional?: boolean
}

/** Four routes into the Group. Each adds at most two short questions, only where they help the team route the message */
export const INQUIRIES: { id: InquiryId; title: L; blurb: L; fields: InquiryField[]; placeholder: L }[] = [
  {
    id: 'partnership',
    title: { en: 'Investment & Partnerships', ar: 'الاستثمار والشراكات', es: 'Inversión y alianzas' },
    blurb: { en: 'Investment opportunities and strategic partnerships.', ar: 'فرص الاستثمار والشراكات الاستراتيجية.', es: 'Oportunidades de inversión y alianzas estratégicas.' },
    fields: [
      {
        id: 'organisation',
        label: { en: 'Organisation type', ar: 'نوع الجهة', es: 'Tipo de organización' },
        optional: true,
        options: [
          { en: 'Industrial company', ar: 'شركة صناعية', es: 'Empresa industrial' },
          { en: 'Investor or fund', ar: 'مستثمر أو صندوق', es: 'Inversor o fondo' },
          { en: 'Financial institution', ar: 'مؤسسة مالية', es: 'Entidad financiera' },
          { en: 'Government or public entity', ar: 'جهة حكومية أو عامة', es: 'Gobierno o entidad pública' },
          { en: 'Other', ar: 'أخرى', es: 'Otro' },
        ],
      },
      {
        id: 'sector',
        label: { en: 'Sector of interest', ar: 'القطاع محل الاهتمام', es: 'Sector de interés' },
        optional: true,
        options: [
          { en: 'Cement and building materials', ar: 'الأسمنت ومواد البناء', es: 'Cemento y materiales de construcción' },
          { en: 'Terminals and logistics', ar: 'المحطات والخدمات اللوجستية', es: 'Terminales y logística' },
          { en: 'Non-ferrous metals', ar: 'المعادن غير الحديدية', es: 'Metales no ferrosos' },
          { en: 'Infrastructure', ar: 'البنية التحتية', es: 'Infraestructuras' },
          { en: 'Other', ar: 'أخرى', es: 'Otro' },
        ],
      },
    ],
    placeholder: { en: 'The opportunity, its scale and the role you see for ITI Group…', ar: 'الفرصة وحجمها والدور الذي تراه لمجموعة ITI…', es: 'La oportunidad, su escala y el papel que prevé para ITI Group…' },
  },
  {
    id: 'procurement',
    title: { en: 'Procurement & Suppliers', ar: 'المشتريات والموردون', es: 'Compras y proveedores' },
    blurb: { en: 'Equipment, materials and services for our operations.', ar: 'المعدات والمواد والخدمات اللازمة لعملياتنا.', es: 'Equipos, materiales y servicios para nuestras operaciones.' },
    fields: [
      {
        id: 'supplies',
        label: { en: 'You supply', ar: 'ما تورّده', es: 'Usted suministra' },
        optional: true,
        options: [
          { en: 'Equipment and spare parts', ar: 'معدات وقطع غيار', es: 'Equipos y repuestos' },
          { en: 'Raw materials and fuels', ar: 'مواد خام ووقود', es: 'Materias primas y combustibles' },
          { en: 'Engineering and technical services', ar: 'خدمات هندسية وفنية', es: 'Ingeniería y servicios técnicos' },
          { en: 'Shipping and freight', ar: 'الشحن والنقل', es: 'Transporte marítimo y fletes' },
          { en: 'Other', ar: 'أخرى', es: 'Otro' },
        ],
      },
    ],
    placeholder: { en: 'What you offer, your references, and the operations it applies to…', ar: 'ما تقدّمه، ومراجعك، والعمليات المعنية…', es: 'Qué ofrece, sus referencias y a qué operaciones se aplica…' },
  },
  {
    id: 'distribution',
    title: { en: 'Distribution & Logistics', ar: 'التوزيع والخدمات اللوجستية', es: 'Distribución y logística' },
    blurb: { en: 'Cement, zinc, cables and terminal services.', ar: 'الأسمنت والزنك والكابلات وخدمات المحطات.', es: 'Cemento, zinc, cables y servicios de terminal.' },
    fields: [
      {
        id: 'product',
        label: { en: 'Product', ar: 'المنتج', es: 'Producto' },
        optional: true,
        options: [
          { en: 'Grey cement', ar: 'أسمنت رمادي', es: 'Cemento gris' },
          { en: 'White cement', ar: 'أسمنت أبيض', es: 'Cemento blanco' },
          { en: 'Supplementary cementitious materials', ar: 'مواد أسمنتية تكميلية', es: 'Materiales cementantes suplementarios' },
          { en: 'Special High Grade zinc', ar: 'زنك عالي الجودة (SHG)', es: 'Zinc Special High Grade' },
          { en: 'Cables', ar: 'كابلات', es: 'Cables' },
          { en: 'Terminal services', ar: 'خدمات المحطات', es: 'Servicios de terminal' },
        ],
      },
      {
        id: 'terminal',
        label: { en: 'Terminal or region', ar: 'المحطة أو المنطقة', es: 'Terminal o región' },
        optional: true,
        options: [
          { en: 'Alexandria, Egypt', ar: 'الإسكندرية، مصر', es: 'Alejandría, Egipto' },
          { en: 'Houston, Texas', ar: 'هيوستن، تكساس', es: 'Houston, Texas' },
          { en: 'Tampa, Florida', ar: 'تامبا، فلوريدا', es: 'Tampa, Florida' },
          { en: 'Gdańsk, Poland', ar: 'غدانسك، بولندا', es: 'Gdańsk, Polonia' },
          { en: 'Ravenna, Italy', ar: 'رافينا، إيطاليا', es: 'Rávena, Italia' },
          { en: 'Benelux', ar: 'البنلوكس', es: 'Benelux' },
          { en: 'Other or not sure', ar: 'أخرى أو لم أحدد', es: 'Otro o no estoy seguro' },
        ],
      },
    ],
    placeholder: { en: 'Volumes, delivery terms and timing, bulk or bagged…', ar: 'الكميات، شروط التسليم والتوقيت، سائب أو معبأ…', es: 'Volúmenes, condiciones y plazos de entrega, a granel o ensacado…' },
  },
  {
    id: 'general',
    title: { en: 'General Inquiry', ar: 'استفسار عام', es: 'Consulta general' },
    blurb: { en: 'Anything else you would like to ask us.', ar: 'أي أمر آخر تودّ أن تسألنا عنه.', es: 'Cualquier otra cosa que quiera consultarnos.' },
    fields: [],
    placeholder: { en: 'Tell us about your inquiry, opportunity, or request…', ar: 'أخبرنا عن استفسارك أو الفرصة أو طلبك…', es: 'Cuéntenos su consulta, oportunidad o solicitud…' },
  },
]

export const CONTACT_FORM = {
  /* the invitation that stands in the section; the form itself opens in a drawer */
  launchEyebrow: { en: 'Send an inquiry', ar: 'أرسل استفسارًا', es: 'Enviar una consulta' },
  launchTitle: { en: 'What would you like to discuss?', ar: 'ما الذي تودّ مناقشته؟', es: '¿De qué le gustaría hablar?' },
  launchCta: { en: 'Start an inquiry', ar: 'ابدأ استفسارًا', es: 'Iniciar una consulta' },
  launchNote: {
    en: 'A short form, about two minutes. It opens your email app; nothing is sent until you press send.',
    ar: 'نموذج قصير يستغرق دقيقتين تقريبًا. يفتح تطبيق البريد لديك، ولا يُرسل شيء حتى تضغط إرسال.',
    es: 'Un formulario breve, de unos dos minutos. Abre su aplicación de correo; no se envía nada hasta que pulse enviar.',
  },
  drawerTitle: { en: 'Tell us about your inquiry', ar: 'أخبرنا عن استفسارك', es: 'Cuéntenos su consulta' },
  emailDirect: { en: 'Email us directly', ar: 'راسلنا مباشرة', es: 'Escríbanos directamente' },
  routesLead: { en: 'Or start from a topic', ar: 'أو ابدأ من موضوع', es: 'O empiece por un tema' },
  closeForm: { en: 'Close the form', ar: 'أغلق النموذج', es: 'Cerrar el formulario' },
  type: { en: 'Inquiry type', ar: 'نوع الاستفسار', es: 'Tipo de consulta' },
  name: { en: 'Full name', ar: 'الاسم الكامل', es: 'Nombre completo' },
  namePh: { en: 'Your full name', ar: 'اسمك الكامل', es: 'Su nombre completo' },
  email: { en: 'Business email', ar: 'البريد الإلكتروني للعمل', es: 'Correo profesional' },
  emailPh: { en: 'name@company.com', ar: 'name@company.com', es: 'nombre@empresa.com' },
  company: { en: 'Company / Organization', ar: 'الشركة / الجهة', es: 'Empresa / Organización' },
  companyPh: { en: 'Organization name', ar: 'اسم الجهة', es: 'Nombre de la organización' },
  country: { en: 'Country', ar: 'الدولة', es: 'País' },
  countryPh: { en: 'Select country', ar: 'اختر الدولة', es: 'Seleccione un país' },
  message: { en: 'Your message', ar: 'رسالتك', es: 'Su mensaje' },
  choose: { en: 'Select', ar: 'اختر', es: 'Seleccione' },
  required: { en: 'required', ar: 'مطلوب', es: 'obligatorio' },
  submit: { en: 'Send inquiry', ar: 'أرسل الاستفسار', es: 'Enviar consulta' },
  submitNote: {
    en: 'Opens your email app with the inquiry addressed to our team. Nothing is sent until you press send.',
    ar: 'يفتح تطبيق البريد لديك والرسالة موجّهة إلى فريقنا، ولا يُرسل شيء حتى تضغط إرسال.',
    es: 'Abre su aplicación de correo con la consulta dirigida a nuestro equipo. No se envía nada hasta que pulse enviar.',
  },
  errors: {
    topic: { en: 'Select an inquiry type.', ar: 'اختر نوع الاستفسار.', es: 'Seleccione un tipo de consulta.' },
    required: { en: 'This field is required.', ar: 'هذا الحقل مطلوب.', es: 'Este campo es obligatorio.' },
    email: { en: 'Enter a valid email address, e.g. name@company.com.', ar: 'أدخل بريدًا إلكترونيًا صحيحًا، مثل name@company.com.', es: 'Introduzca una dirección de correo válida, p. ej. nombre@empresa.com.' },
    message: { en: 'Please add a few more details (at least 20 characters).', ar: 'أضف مزيدًا من التفاصيل (20 حرفًا على الأقل).', es: 'Añada algunos detalles más (al menos 20 caracteres).' },
    summary: { en: 'Please review the highlighted fields.', ar: 'يُرجى مراجعة الحقول المحددة.', es: 'Revise los campos resaltados.' },
  },
  doneTitle: { en: 'Your inquiry is ready in your email app.', ar: 'رسالتك جاهزة في تطبيق البريد.', es: 'Su consulta está lista en su aplicación de correo.' },
  doneBody: {
    en: 'Review it and press send to reach our team. If no email app opened, copy the inquiry and send it to',
    ar: 'راجعها واضغط إرسال لتصل إلى فريقنا. إن لم يُفتح تطبيق البريد، انسخ الرسالة وأرسلها إلى',
    es: 'Revísela y pulse enviar para contactar con nuestro equipo. Si no se abrió ninguna aplicación de correo, copie la consulta y envíela a',
  },
  copyInquiry: { en: 'Copy inquiry', ar: 'انسخ الرسالة', es: 'Copiar consulta' },
  copiedInquiry: { en: 'Copied', ar: 'تم النسخ', es: 'Copiado' },
  edit: { en: 'Edit inquiry', ar: 'عدّل الرسالة', es: 'Editar consulta' },
}
