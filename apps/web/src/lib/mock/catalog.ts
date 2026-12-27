
/** UI-only shape for enriched demo category cards; deliberately separate from API Category. */
export interface DemoCategory {
  slug: string;
  title: string;
  description: string;
  productCount: number;
  icon: string;
  subcategories: string[];
}

/**
 * Demonstration catalog data — isolated from production API integration.
 * Every surface rendering this data must disclose that it is نمایشی (sample).
 */

export const DEMO_CATEGORIES: DemoCategory[] = [
  {
    slug: "flours-grains-starches", title: "آرد، غلات و نشاسته", description: "آردها، غلات و انواع نشاسته مورد استفاده در نانوایی، قنادی و تولید مواد غذایی.", productCount: 0, icon: "🌾", subcategories: ["آرد نان", "آرد قنادی و کیک", "آرد نول و ستاره", "آرد کامل و سبوس‌دار", "آرد بدون گلوتن", "آرد بادام و نارگیل", "آرد چاودار و جو", "سمولینا و آرد ذرت", "نشاسته ذرت", "نشاسته گندم", "نشاسته سیب‌زمینی", "نشاسته تاپیوکا"]
  },
  {
    slug: "chocolate-cocoa", title: "شکلات، کاکائو و فرآورده‌های آن", description: "شکلات و فرآورده‌های کاکائویی برای قنادی، شکلات‌سازی و تولید حرفه‌ای.", productCount: 0, icon: "🍫", subcategories: ["شکلات کوپرتور", "شکلات تلخ", "شکلات شیری", "شکلات سفید", "شکلات سکه‌ای و چیپسی", "شکلات کامپاند", "پودر کاکائو طبیعی", "پودر کاکائو آلکالایز", "کره کاکائو", "لیکور و خمیر کاکائو", "پوشش و روکش شکلات", "شکلات مخصوص قالب‌گیری"]
  },
  {
    slug: "sugars-syrups", title: "شکر، شیرین‌کننده و شربت", description: "انواع شکر، شیرین‌کننده و شربت برای فرمولاسیون نان، شیرینی و دسر.", productCount: 0, icon: "🍯", subcategories: ["شکر سفید", "شکر قهوه‌ای", "پودر قند", "شکر دانه‌ریز", "شکر اینورت", "گلوکز مایع", "گلوکز پودری", "شربت گلوکز", "فروکتوز", "عسل", "ملاس", "شربت ذرت", "شیرین‌کننده‌های رژیمی"]
  },
  {
    slug: "dairy-cream", title: "لبنیات، خامه و فرآورده‌های شیر", description: "خامه و مواد لبنی مورد نیاز قنادی، نانوایی و صنایع غذایی.", productCount: 0, icon: "🥛", subcategories: ["خامه قنادی", "خامه لبنی", "خامه گیاهی", "خامه مخصوص فیلینگ", "شیر خشک کامل", "شیر خشک بدون چربی", "پودر آب‌پنیر", "پودر پروتئین شیر", "کره حیوانی", "پنیر خامه‌ای", "پنیر ماسکارپونه", "شیر تغلیظ‌شده", "پودر ماست"]
  },
  {
    slug: "oils-fats-margarine", title: "روغن، چربی و مارگارین", description: "روغن‌ها و چربی‌های تخصصی برای خمیر، کرم، فیلینگ و شکلات.", productCount: 0, icon: "🧈", subcategories: ["مارگارین قنادی", "مارگارین لایه‌ای", "روغن صاف قنادی", "شورتنینگ", "روغن مخصوص سرخ‌کردن", "روغن نارگیل", "روغن پالم", "روغن آفتابگردان", "کره حیوانی", "چربی مخصوص شکلات", "چربی مخصوص کرم و فیلینگ"]
  },
  {
    slug: "yeast-bread-improvers", title: "خمیرمایه، بهبوددهنده و مواد تخمیر", description: "خمیرمایه و بهبوددهنده‌های تخصصی برای نان و محصولات تخمیری.", productCount: 0, icon: "🥖", subcategories: ["خمیرمایه خشک", "خمیرمایه فوری", "خمیرمایه تازه", "بهبوددهنده نان", "بهبوددهنده آرد", "بهبوددهنده کیک", "بهبوددهنده کروسان", "گلوتن گندم", "آنزیم‌های نانوایی", "اسید اسکوربیک", "مخلوط تخمیر تخصصی", "خمیر ترش خشک"]
  },
  {
    slug: "additives-emulsifiers-stabilizers", title: "افزودنی‌ها، امولسیفایر و پایدارکننده", description: "افزودنی‌های مجاز خوراکی برای بهبود بافت، پایداری و عملکرد محصولات.", productCount: 0, icon: "🧪", subcategories: ["امولسیفایر کیک", "امولسیفایر نان", "لسیتین", "مونو و دی‌گلیسیرید", "زانتان گام", "گوارگام", "CMC", "ژلاتین", "پکتین", "آگار آگار", "نشاسته اصلاح‌شده", "آنزیم‌های تخصصی", "ضدکف", "بهبود بافت و ماندگاری"]
  },
  {
    slug: "colors-flavors", title: "رنگ، اسانس و طعم‌دهنده", description: "رنگ‌ها، اسانس‌ها و طعم‌دهنده‌های خوراکی برای کاربردهای قنادی و صنعتی.", productCount: 0, icon: "🎨", subcategories: ["رنگ خوراکی ژله‌ای", "رنگ خوراکی مایع", "رنگ پودری", "رنگ محلول در چربی", "رنگ محلول در آب", "رنگ مخصوص شکلات", "اسانس وانیل", "اسانس میوه", "اسانس کره و خامه", "اسانس نان", "عصاره طبیعی", "طعم‌دهنده پودری", "طعم‌دهنده مایع", "وانیلین"]
  },
  {
    slug: "nuts-seeds-fruits", title: "مغزها، دانه‌ها و میوه‌ها", description: "مغزها، دانه‌ها و میوه‌های خشک و آماده مصرف برای تولید و تزئین.", productCount: 0, icon: "🥜", subcategories: ["پسته", "بادام", "گردو", "فندق", "بادام هندی", "کنجد", "تخمه و دانه‌های خوراکی", "نارگیل خشک", "کشمش", "خرما", "انجیر خشک", "زردآلو خشک", "کرنبری", "میوه خشک و فریزدرای", "خلال و پودر مغزها"]
  },
  {
    slug: "fillings-creams-centers", title: "فیلینگ، کرم و مواد میانی", description: "فیلینگ‌ها و کرم‌های آماده یا تخصصی برای انواع شیرینی و دسر.", productCount: 0, icon: "🍮", subcategories: ["فیلینگ میوه‌ای", "فیلینگ شکلاتی", "فیلینگ کرمی", "فیلینگ پسته", "فیلینگ فندق", "کرم پیراشکی", "کرم کاسترد", "کرم پاتیسیر", "کرم آماده قنادی", "مربا و مارمالاد صنعتی", "پوره میوه", "مغزی آماده شیرینی"]
  },
  {
    slug: "gels-glazes-toppings-decor", title: "ژل، گلیز، تاپینگ و تزئینات خوراکی", description: "ژل‌ها، روکش‌ها، تاپینگ‌ها و تزئینات خوراکی برای محصولات قنادی.", productCount: 0, icon: "✨", subcategories: ["ژل بریلو", "گلیز میوه‌ای", "تاپینگ شکلات", "سس کارامل", "سس میوه", "فوندانت", "آیسینگ", "خامه تزئینی", "دراژه", "ترافل", "اسپرینکلز", "ورق طلا و نقره خوراکی", "تزئینات شکری", "پودر براق‌کننده خوراکی"]
  },
  {
    slug: "mixes-prepared-powders", title: "پودرها و مخلوط‌های آماده", description: "پودرها و میکس‌های آماده برای تولید سریع و یکنواخت محصولات.", productCount: 0, icon: "🧁", subcategories: ["پودر کیک", "پودر پنکیک", "پودر وافل", "پودر براونی", "پودر کرم", "پودر کاسترد", "پودر موس", "پودر ژله", "پودر بستنی", "پودر نان", "پودر دونات", "پودر دسر", "مخلوط آماده نان و شیرینی"]
  },
  {
    slug: "eggs-egg-products", title: "تخم‌مرغ و فرآورده‌های آن", description: "تخم‌مرغ و فرآورده‌های مایع و پودری مورد استفاده در تولید غذایی.", productCount: 0, icon: "🥚", subcategories: ["تخم‌مرغ صنعتی", "پودر تخم‌مرغ کامل", "پودر سفیده", "پودر زرده", "سفیده مایع", "زرده مایع", "فرآورده‌های جایگزین تخم‌مرغ"]
  },
  {
    slug: "bakery-pastry-equipment", title: "ابزار و تجهیزات قنادی و نانوایی", description: "ابزار، ماشین‌آلات و تجهیزات کارگاهی قنادی و نانوایی.", productCount: 0, icon: "🧰", subcategories: ["قالب کیک", "قالب شکلات", "قالب سیلیکونی", "قالب نان", "سینی فر", "قیف و ماسوره", "کاردک و پالت", "ابزار تزئین", "ترازو", "دماسنج", "همزن", "میکسر صنعتی", "فر و تجهیزات پخت", "دستگاه شکلات‌سازی", "تجهیزات بسته‌بندی", "تجهیزات سردخانه و نگهداری"]
  },
  {
    slug: "packaging-containers", title: "بسته‌بندی، ظروف و ملزومات عرضه", description: "جعبه‌ها، ظروف و مواد بسته‌بندی برای نگهداری و عرضه محصولات.", productCount: 0, icon: "🎁", subcategories: ["جعبه شیرینی", "جعبه کیک", "جعبه شکلات", "جعبه دونات", "کپسول کاپ‌کیک", "کاغذ روغنی", "کاغذ مومی", "سلفون و فیلم بسته‌بندی", "ظروف دسر", "ظروف یکبارمصرف", "لیبل و برچسب", "روبان و تزئین بسته", "بسته‌بندی صنعتی و عمده"]
  },
  {
    slug: "specialty-industrial-ingredients", title: "مواد اولیه تخصصی و صنعتی", description: "مواد اولیه تخصصی برای تولید صنعتی و کنترل ویژگی‌های محصول.", productCount: 0, icon: "🏭", subcategories: ["اسیدهای خوراکی", "نگهدارنده‌ها", "آنتی‌اکسیدان‌ها", "فیبرهای خوراکی", "پروتئین‌های صنعتی", "مواد کنترل رطوبت", "مواد کنترل اسیدیته", "مواد افزایش ماندگاری", "مواد بهبود بافت", "مواد اولیه مخصوص تولید انبوه"]
  },
  {
    slug: "ingredients-special-products", title: "مواد اولیه محصولات خاص", description: "مواد اولیه متناسب با فرمول و فرآیند تولید محصولات تخصصی.", productCount: 0, icon: "🥐", subcategories: ["مواد اولیه کروسان و خمیر لایه‌ای", "مواد اولیه دونات", "مواد اولیه بیسکویت", "مواد اولیه کلوچه", "مواد اولیه ویفر", "مواد اولیه بستنی", "مواد اولیه شکلات‌سازی", "مواد اولیه آبنبات و تافی", "مواد اولیه حلوا و شیرینی سنتی", "مواد اولیه نان فانتزی", "مواد اولیه پیتزا و محصولات شور"]
  },
  {
    slug: "workshop-hygiene-supplies", title: "بهداشت و ملزومات کارگاهی", description: "ملزومات بهداشت، نظافت و نگهداری محیط کار تولید مواد غذایی.", productCount: 0, icon: "🧼", subcategories: ["شوینده صنعتی مجاز صنایع غذایی", "ضدعفونی‌کننده سطوح", "دستکش و ملزومات بهداشتی", "کلاه و لباس کار", "تجهیزات نظافت", "ملزومات نگهداری و انبار", "ظروف نگهداری مواد اولیه"]
  }
];

/** UI-only brand records for the local demo catalog; not an API contract. */
export interface DemoBrand {
  slug: string;
  title: string;
  origin: string;
  description: string;
  productCount: number;
}

export const DEMO_BRANDS: DemoBrand[] = [
  { slug: "barry-callebaut", title: "باری کالبو", origin: "بلژیک", description: "شکلات و پوشش‌های حرفه‌ای قنادی با سابقه بیش از یک سده.", productCount: 34 },
  { slug: "callebaut", title: "کالبو", origin: "بلژیک", description: "شکلات کوپرتور و پودر کاکائو مورد استفاده قنادی‌های حرفه‌ای.", productCount: 41 },
  { slug: "sahar", title: "سحر", origin: "ایران", description: "مواد اولیه قنادی و رنگ و اسانس با تولید داخلی.", productCount: 28 },
  { slug: "saf-nz", title: "سف نیوزیلند", origin: "نیوزیلند", description: "خمیرمایه و بهبوددهنده‌های تخصصی نان و شیرینی.", productCount: 19 },
  { slug: "dim144", title: "دیم ۱۴۴", origin: "فرانسه", description: "رنگ‌ها و طعم‌دهنده‌های غلیظ مخصوص قنادی.", productCount: 22 },
  { slug: "cocoa-iran", title: "کاکائو ایرانیان", origin: "ایران", description: "پودر کاکائو و کره کاکائو با تولید داخلی.", productCount: 16 },
];

/** UI-only supplier records for the local demo catalog; not an API contract. */
export interface DemoSupplier {
  slug: string;
  name: string;
  city: string;
  businessType: string;
  productCount: number;
  rating: number;
  joinedYear: number;
  verified: boolean;
  description: string;
  specialties: string[];
}

export const DEMO_SUPPLIERS: DemoSupplier[] = [
  {
    slug: "tehran-cocoa-house",
    name: "خانه کاکائو تهران",
    city: "تهران",
    businessType: "واردکننده و توزیع‌کننده",
    productCount: 84,
    rating: 4.8,
    joinedYear: 1398,
    verified: true,
    description: "تأمین شکلات کوپرتور، پودر کاکائو و مواد اولیه ویژه کارگاه‌های قنادی در تهران و شهرستان‌ها.",
    specialties: ["شکلات کوپرتور", "پودر کاکائو", "پوشش کیک"],
  },
  {
    slug: "shiraz-pastry-depot",
    name: "انبار شیرینی‌سازی شیراز",
    city: "شیراز",
    businessType: "عمده‌فروش مواد قنادی",
    productCount: 62,
    rating: 4.7,
    joinedYear: 1399,
    verified: true,
    description: "تأمین خامه، آرد قنادی و ملزومات بسته‌بندی برای شیرینی‌فروشی‌ها و کافه‌ها.",
    specialties: ["خامه قنادی", "بسته‌بندی", "آرد قنادی"],
  },
  {
    slug: "mashhad-baking-supply",
    name: "تأمین نان و قنادی مشهد",
    city: "مشهد",
    businessType: "تولیدکننده و پخش‌کننده",
    productCount: 47,
    rating: 4.6,
    joinedYear: 1400,
    verified: true,
    description: "تخصص در خمیرمایه، بهبوددهنده و مواد اولیه نانوایی صنعتی و سنتی.",
    specialties: ["خمیرمایه", "بهبوددهنده", "آرد نان"],
  },
  {
    slug: "isfahan-flavor-lab",
    name: "آزمایشگاه طعم اصفهان",
    city: "اصفهان",
    businessType: "تولیدکننده رنگ و اسانس",
    productCount: 38,
    rating: 4.9,
    joinedYear: 1397,
    verified: true,
    description: "تولید و عرضه رنگ‌های خوراکی و اسانس‌های طبیعی برای قنادی و نانوایی.",
    specialties: ["رنگ خوراکی", "اسانس", "عصاره وانیل"],
  },
  {
    slug: "karaj-packaging-co",
    name: "بسته‌بندی پیشه کرج",
    city: "کرج",
    businessType: "تولیدکننده بسته‌بندی",
    productCount: 55,
    rating: 4.5,
    joinedYear: 1401,
    verified: false,
    description: "کپسول کاغذی، جعبه‌های شیرینی و سلفون‌های بهداشتی در حجم‌های عمده.",
    specialties: ["کپسول کاپ‌کیک", "جعبه شیرینی"],
  },
];

const makeTiers = (base: number): Array<{ minQuantity: number; unitPrice: number }> => [
  { minQuantity: 1, unitPrice: base },
  { minQuantity: 5, unitPrice: Math.round(base * 0.94) },
  { minQuantity: 10, unitPrice: Math.round(base * 0.89) },
  { minQuantity: 25, unitPrice: Math.round(base * 0.84) },
];

export const DEMO_PRODUCTS = [
  {
    id: "p-101",
    slug: "couverture-dark-chocolate-70",
    title: "شکلات کوپرتور تلخ ۷۰٪ باری کالبو",
    brandSlug: "barry-callebaut",
    brandName: "باری کالبو",
    categorySlug: "chocolate-cocoa",
    categoryName: "شکلات و کاکائو",
    supplierSlug: "tehran-cocoa-house",
    supplierName: "خانه کاکائو تهران",
    unit: "کیلوگرم",
    minOrderQuantity: 5,
    stockQuantity: 240,
    stockState: "in_stock",
    basePrice: 685000,
    wholesaleTiers: makeTiers(685000),
    description: "شکلات کوپرتور تلخ با ۷۰٪ کاکائو، مناسب برای پوشش کیک، گاناش و شیرینی‌های حرفه‌ای. بافت روان و پایداری بالا در دمای کارگاه.",
    specifications: [
      { label: "درصد کاکائو", value: "۷۰٪" },
      { label: "وزن بسته", value: "۵ کیلوگرم" },
      { label: "کشور سازنده", value: "بلژیک" },
      { label: "شرایط نگهداری", value: "۱۶ تا ۲۰ درجه سانتی‌گراد" },
      { label: "ماندگاری", value: "۲۴ ماه" },
    ],
    galleryLabels: ["نمای بسته‌بندی", "بافت و برش", "برچسب مشخصات"],
    tags: ["کوپرتور", "تلخ", "پوشش کیک"],
    rating: 4.9,
    reviewCount: 38,
  },
  {
    id: "p-102",
    slug: "professional-cocoa-powder",
    title: "پودر کاکائو حرفه‌ای ۱۰۰٪ خالص",
    brandSlug: "cocoa-iran",
    brandName: "کاکائویرانیان",
    categorySlug: "chocolate-cocoa",
    categoryName: "شکلات و کاکائو",
    supplierSlug: "tehran-cocoa-house",
    supplierName: "خانه کاکائو تهران",
    unit: "کیلوگرم",
    minOrderQuantity: 2,
    stockQuantity: 86,
    stockState: "in_stock",
    basePrice: 490000,
    wholesaleTiers: makeTiers(490000),
    description: "پودر کاکائو خالص بدون شکر افزوده، مناسب کیک اسفنجی، کرم و نوشیدنی‌های گرم صنعتی.",
    specifications: [
      { label: "چربی کاکائو", value: "۲۰ تا ۲۲٪" },
      { label: "وزن بسته", value: "۱ کیلوگرم" },
      { label: "شکر افزوده", value: "ندارد" },
      { label: "ماندگاری", value: "۱۸ ماه" },
    ],
    galleryLabels: ["قوطی محصول", "پودر ریز", "اطلاعات تغذیه‌ای"],
    tags: ["کاکائو", "بدون شکر", "کیک"],
    rating: 4.7,
    reviewCount: 26,
  },
  {
    id: "p-103",
    slug: "wholesale-whipping-cream",
    title: "خامه قنادی فرم‌گیر ۳۵٪ چربی",
    brandSlug: "sahar",
    brandName: "سحر",
    categorySlug: "cream-dairy",
    categoryName: "خامه و لبنیات",
    supplierSlug: "shiraz-pastry-depot",
    supplierName: "انبار شیرینی‌سازی شیراز",
    unit: "کیلوگرم",
    minOrderQuantity: 4,
    stockQuantity: 18,
    stockState: "low_stock",
    basePrice: 235000,
    wholesaleTiers: makeTiers(235000),
    description: "خامه قنادی با پایداری بالا برای تزئین کیک و شیرینی، بسته‌بندی شده در کارتن‌های ۴ کیلوگرمی.",
    specifications: [
      { label: "چربی", value: "۳۵٪" },
      { label: "بسته‌بندی", value: "کارتن ۴ کیلوگرم" },
      { label: "دمای نگهداری", value: "۲ تا ۶ درجه سانتی‌گراد" },
      { label: "ماندگاری", value: "۴۵ روز" },
    ],
    galleryLabels: ["کارتن خامه", "بافت فرم‌گرفته", "برچسب دمای نگهداری"],
    tags: ["خامه", "تزئین کیک", "زنجیره سرد"],
    rating: 4.6,
    reviewCount: 19,
  },
  {
    id: "p-104",
    slug: "silicone-pastry-mold-set",
    title: "قالب سیلیکونی شیرینی ۲۴ خانه حرفه‌ای",
    brandSlug: "sahar",
    brandName: "سحر",
    categorySlug: "pastry-tools",
    categoryName: "ابزار قنادی",
    supplierSlug: "shiraz-pastry-depot",
    supplierName: "انبار شیرینی‌سازی شیراز",
    unit: "عدد",
    minOrderQuantity: 10,
    stockQuantity: 140,
    stockState: "in_stock",
    basePrice: 185000,
    wholesaleTiers: makeTiers(185000),
    description: "قالب سیلیکونی مقاوم به دمای بالا با رهاسازی آسان، مناسب کاپ‌کیک، مافین و شیرینی مینی.",
    specifications: [
      { label: "تعداد خانه", value: "۲۴ خانه" },
      { label: "جنس", value: "سیلیکون خوراکی" },
      { label: "تحمل دما", value: "۴۰- تا ۲۳۰ درجه" },
      { label: "رنگ", value: "خاکستری" },
    ],
    galleryLabels: ["نمای کامل قالب", "ابعاد خانه‌ها", "بسته‌بندی"],
    tags: ["قالب", "سیلیکون", "مافین"],
    rating: 4.8,
    reviewCount: 41,
  },
  {
    id: "p-105",
    slug: "cupcake-paper-cups-500",
    title: "کپسول کاغذی کاپ‌کیک بسته ۵۰۰ عددی",
    brandSlug: "sahar",
    brandName: "سحر",
    categorySlug: "packaging",
    categoryName: "بسته‌بندی",
    supplierSlug: "karaj-packaging-co",
    supplierName: "بسته‌بندی پیشه کرج",
    unit: "بسته",
    minOrderQuantity: 6,
    stockQuantity: 320,
    stockState: "in_stock",
    basePrice: 120000,
    wholesaleTiers: makeTiers(120000),
    description: "کپسول کاغذی بهداشتی مقاوم در برابر روغن، مناسب خطوط تولید کاپ‌کیک و مافین.",
    specifications: [
      { label: "تعداد در بسته", value: "۵۰۰ عدد" },
      { label: "قطر دهانه", value: "۷ سانتی‌متر" },
      { label: "جنس", value: "کاغذ فودگرید" },
      { label: "قابل استفاده در فر", value: "بله" },
    ],
    galleryLabels: ["بسته ۵۰۰ عددی", "نمونه چاپ‌شده", "ابعاد"],
    tags: ["کپسول", "کاپ‌کیک", "بسته‌بندی"],
    rating: 4.5,
    reviewCount: 14,
  },
  {
    id: "p-106",
    slug: "cake-flour-kg25",
    title: "آرد قنادی و کیک کیسه ۲۵ کیلوگرمی",
    brandSlug: "saf-nz",
    brandName: "سف نیوزیلند",
    categorySlug: "flours-powders",
    categoryName: "آرد و پودرها",
    supplierSlug: "mashhad-baking-supply",
    supplierName: "تأمین نان و قنادی مشهد",
    unit: "کیسه",
    minOrderQuantity: 2,
    stockQuantity: 12,
    stockState: "low_stock",
    basePrice: 415000,
    wholesaleTiers: makeTiers(415000),
    description: "آرد نرم با پروتئین متعادل برای کیک اسفنجی، بیسکویت و شیرینی خشک.",
    specifications: [
      { label: "وزن کیسه", value: "۲۵ کیلوگرم" },
      { label: "پروتئین", value: "۸ تا ۹٪" },
      { label: "درجه آسیاب", value: "نرم" },
      { label: "ماندگاری", value: "۶ ماه" },
    ],
    galleryLabels: ["کیسه ۲۵ کیلویی", "بافت آرد", "برچسب کیفیت"],
    tags: ["آرد", "کیک", "عمده"],
    rating: 4.7,
    reviewCount: 22,
  },
  {
    id: "p-107",
    slug: "concentrated-food-colors",
    title: "مجموعه رنگ خوراکی غلیظ ۱۲ رنگ",
    brandSlug: "dim144",
    brandName: "دیم ۱۴۴",
    categorySlug: "flavors-colors",
    categoryName: "رنگ و اسانس",
    supplierSlug: "isfahan-flavor-lab",
    supplierName: "آزمایشگاه طعم اصفهان",
    unit: "مجموعه",
    minOrderQuantity: 1,
    stockQuantity: 45,
    stockState: "in_stock",
    basePrice: 950000,
    wholesaleTiers: makeTiers(950000),
    description: "۱۲ رنگ خوراکی غلیظ با قدرت رنگ‌دهی بالا و پایداری در پخت، مناسب خامه، فوندانت و کیک.",
    specifications: [
      { label: "تعداد رنگ", value: "۱۲ رنگ" },
      { label: "حجم هر بطری", value: "۳۰ میلی‌لیتر" },
      { label: "پایه", value: "آب‌پایه" },
      { label: "ماندگاری", value: "۲۴ ماه" },
    ],
    galleryLabels: ["مجموعه ۱۲ رنگ", "بطری‌ها", "نمونه رنگ‌دهی"],
    tags: ["رنگ خوراکی", "فوندانت", "غلیظ"],
    rating: 4.9,
    reviewCount: 17,
  },
  {
    id: "p-108",
    slug: "instant-yeast-10kg",
    title: "خمیرمایه فوری صنعتی کارتن ۱۰ کیلوگرم",
    brandSlug: "saf-nz",
    brandName: "سف نیوزیلند",
    categorySlug: "bakery-supplies",
    categoryName: "ملزومات نانوایی",
    supplierSlug: "mashhad-baking-supply",
    supplierName: "تأمین نان و قنادی مشهد",
    unit: "کارتن",
    minOrderQuantity: 1,
    stockQuantity: 0,
    stockState: "out_of_stock",
    basePrice: 1380000,
    wholesaleTiers: makeTiers(1380000),
    description: "خمیرمایه فوری با سرعت تخمیر بالا و یکنواخت، مناسب نانوایی‌های صنعتی و خطوط تولید.",
    specifications: [
      { label: "وزن کارتن", value: "۱۰ کیلوگرم" },
      { label: "بسته داخلی", value: "۲۰ بسته ۵۰۰ گرمی" },
      { label: "نوع", value: "فوری خشک" },
      { label: "ماندگاری", value: "۲۴ ماه" },
    ],
    galleryLabels: ["کارتن ۱۰ کیلویی", "بسته داخلی", "دستور مصرف"],
    tags: ["خمیرمایه", "نانوایی", "صنعتی"],
    rating: 4.8,
    reviewCount: 31,
  },
  {
    id: "p-109",
    slug: "vanilla-extract-1l",
    title: "عصاره طبیعی وانیل ۱ لیتری",
    brandSlug: "dim144",
    brandName: "دیم ۱۴۴",
    categorySlug: "flavors-colors",
    categoryName: "رنگ و اسانس",
    supplierSlug: "isfahan-flavor-lab",
    supplierName: "آزمایشگاه طعم اصفهان",
    unit: "بطری",
    minOrderQuantity: 2,
    stockQuantity: 74,
    stockState: "in_stock",
    basePrice: 620000,
    wholesaleTiers: makeTiers(620000),
    description: "عصاره غلیظ وانیل برای کیک، کرم و بستنی با رایحه طبیعی و بدون رنگ افزوده.",
    specifications: [
      { label: "حجم", value: "۱ لیتر" },
      { label: "منشأ", value: "وانیل طبیعی" },
      { label: "بسته‌بندی", value: "بطری پلاستیکی مقاوم" },
      { label: "ماندگاری", value: "۲۴ ماه" },
    ],
    galleryLabels: ["بطری ۱ لیتری", "برچسب", "کارتن ارسال"],
    tags: ["وانیل", "عصاره", "طعم‌دهنده"],
    rating: 4.6,
    reviewCount: 12,
  },
  {
    id: "p-110",
    slug: "pistachio-slivered-5kg",
    title: "پسته پوست‌کنده خلال‌شده درجه یک ۵ کیلوگرم",
    brandSlug: "sahar",
    brandName: "سحر",
    categorySlug: "nuts-dried-fruit",
    categoryName: "مغز و میوه خشک",
    supplierSlug: "tehran-cocoa-house",
    supplierName: "خانه کاکائو تهران",
    unit: "کیلوگرم",
    minOrderQuantity: 3,
    stockQuantity: 41,
    stockState: "in_stock",
    basePrice: 890000,
    wholesaleTiers: makeTiers(890000),
    description: "مغز پسته خلال‌شده تازه و یکدست برای تزئین شیرینی، حلوا و شکلات.",
    specifications: [
      { label: "نوع", value: "پسته احمدآقایی" },
      { label: "درجه", value: "درجه یک" },
      { label: "بسته‌بندی", value: "کیسه ۵ کیلوگرم" },
      { label: "انبارداری", value: "جای خشک و خنک" },
    ],
    galleryLabels: ["کیسه پسته", "دانه‌ها", "بسته‌بندی عمده"],
    tags: ["پسته", "مغز", "تزئین"],
    rating: 4.9,
    reviewCount: 29,
  },
  {
    id: "p-111",
    slug: "pastry-box-500gr",
    title: "جعبه شیرینی مقوایی ۵۰۰ گرمی بسته ۵۰ عددی",
    brandSlug: "sahar",
    brandName: "سحر",
    categorySlug: "packaging",
    categoryName: "بسته‌بندی",
    supplierSlug: "karaj-packaging-co",
    supplierName: "بسته‌بندی پیشه کرج",
    unit: "بسته",
    minOrderQuantity: 4,
    stockQuantity: 96,
    stockState: "in_stock",
    basePrice: 310000,
    wholesaleTiers: makeTiers(310000),
    description: "جعبه مقوایی محکم با پنجره شفاف، مناسب عرضه شیرینی خشک و تر.",
    specifications: [
      { label: "تعداد در بسته", value: "۵۰ عدد" },
      { label: "ظرفیت", value: "۵۰۰ گرم" },
      { label: "جنس", value: "مقوای ۳۵۰ گرم" },
      { label: "چاپ", value: "ساده قابل چاپ" },
    ],
    galleryLabels: ["جعبه باز", "نمونه چاپی", "بسته ۵۰ عددی"],
    tags: ["جعبه", "شیرینی", "عرضه"],
    rating: 4.4,
    reviewCount: 11,
  },
  {
    id: "p-112",
    slug: "bread-improver-10kg",
    title: "بهبوددهنده نان صنعتی کیسه ۱۰ کیلوگرم",
    brandSlug: "saf-nz",
    brandName: "سف نیوزیلند",
    categorySlug: "bakery-supplies",
    categoryName: "ملزومات نانوایی",
    supplierSlug: "mashhad-baking-supply",
    supplierName: "تأمین نان و قنادی مشهد",
    unit: "کیسه",
    minOrderQuantity: 1,
    stockQuantity: 53,
    stockState: "in_stock",
    basePrice: 760000,
    wholesaleTiers: makeTiers(760000),
    description: "بهبوددهنده ویژه نان‌های صنعتی برای افزایش حجم، نرمی و ماندگاری.",
    specifications: [
      { label: "وزن کیسه", value: "۱۰ کیلوگرم" },
      { label: "میزان مصرف", value: "۰٫۵٪ وزن آرد" },
      { label: "کاربرد", value: "نان صنعتی" },
      { label: "ماندگاری", value: "۱۲ ماه" },
    ],
    galleryLabels: ["کیسه محصول", "برچسب مصرف", "پالت ارسال"],
    tags: ["بهبوددهنده", "نان", "صنعتی"],
    rating: 4.7,
    reviewCount: 16,
  },
];

export type DemoProduct = (typeof DEMO_PRODUCTS)[number];

export function findProduct(slug: string): DemoProduct | undefined {
  return DEMO_PRODUCTS.find((product) => product.slug === slug);
}

export function findCategory(slug: string): DemoCategory | undefined {
  return DEMO_CATEGORIES.find((category) => category.slug === slug);
}

export function findBrand(slug: string): DemoBrand | undefined {
  return DEMO_BRANDS.find((brand) => brand.slug === slug);
}

export function findSupplier(slug: string): DemoSupplier | undefined {
  return DEMO_SUPPLIERS.find((supplier) => supplier.slug === slug);
}

export function demoCatalogSlugs() {
  return {
    products: DEMO_PRODUCTS.map((product) => product.slug),
    categories: DEMO_CATEGORIES.map((category) => category.slug),
    brands: DEMO_BRANDS.map((brand) => brand.slug),
    suppliers: DEMO_SUPPLIERS.map((supplier) => supplier.slug),
  };
}
