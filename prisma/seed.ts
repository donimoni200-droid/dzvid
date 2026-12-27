/**
 * DzVid seed:
 *  - platform settings (single row)
 *  - all 58 Algerian wilayas
 *  - admin account (from ADMIN_EMAIL / ADMIN_PASSWORD env)
 *  - when SEED_DEMO=true: realistic demo data (creators, brands, briefs,
 *    applications, orders across several states with a fully consistent ledger).
 *
 * Run: npm run db:seed
 */
import { PrismaClient, type OrderStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

import { WILAYAS } from "./data/wilayas";
import { calcOrderAmounts } from "../src/server/money";
import {
  ledgerEntriesForOrderCompletion,
  ledgerEntriesForOrderFunding,
} from "../src/server/ledger";
import {
  calcProgramCommission,
  ledgerEntriesForProgramSale,
  ledgerEntriesForProgramTopup,
} from "../src/server/programs/commission";
import { generateOrderCode } from "../src/server/orders/codes";

const db = new PrismaClient();

const DAY = 86_400_000;
const now = () => new Date();
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const daysFromNow = (n: number) => new Date(Date.now() + n * DAY);

async function seedWilayas() {
  for (const wilaya of WILAYAS) {
    await db.wilaya.upsert({
      where: { id: wilaya.id },
      update: { nameAr: wilaya.nameAr, nameFr: wilaya.nameFr },
      create: wilaya,
    });
  }
  console.log(`Seeded ${WILAYAS.length} wilayas`);
}

async function seedPlatformSettings() {
  await db.platformSetting.upsert({
    where: { id: "main" },
    update: {},
    create: {
      id: "main",
      brandFeePercent: 5,
      creatorCommissionPercent: 15,
      programCommissionPercent: 10,
      minPayout: 2000,
      autoApproveDays: 5,
      minBudgetPerVideo: 3000,
    },
  });
  console.log("Seeded platform settings");
}

async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL ?? "admin@dzvid.dz").toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "Admin#2025";
  const passwordHash = await bcrypt.hash(password, 10);

  await db.user.upsert({
    where: { email },
    update: { passwordHash, role: "ADMIN" },
    create: {
      email,
      passwordHash,
      role: "ADMIN",
      emailVerifiedAt: now(),
      locale: "ar",
    },
  });
  console.log(`Seeded admin account: ${email}`);
}

// ─── Demo data ───────────────────────────────────────────────────────────────

const DEMO_PASSWORD = "Demo#2025";

interface CreatorSpec {
  email: string;
  displayName: string;
  gender: "MALE" | "FEMALE";
  birthYear: number;
  wilayaId: number;
  languages: ("DARIJA" | "ARABIC" | "FRENCH" | "KABYLE" | "ENGLISH")[];
  niches: ("BEAUTY" | "FASHION" | "HOME" | "TECH" | "FOOD" | "HEALTH" | "KIDS" | "SPORT" | "CARS" | "EDUCATION" | "APPS" | "OTHER")[];
  contentTypes: ("TALKING_HEAD" | "UNBOXING" | "VOICEOVER" | "TUTORIAL" | "TESTIMONIAL" | "SKIT")[];
  basePrice: number;
  bio: string;
  instagramUrl?: string;
  tiktokUrl?: string;
  verificationStatus: "PENDING" | "VERIFIED";
  portfolio: { title: string }[];
}

const CREATOR_SPECS: CreatorSpec[] = [
  {
    email: "amina@demo.dz",
    displayName: "أمينة بلقاسم",
    gender: "FEMALE",
    birthYear: 1998,
    wilayaId: 15,
    languages: ["DARIJA", "ARABIC", "FRENCH"],
    niches: ["BEAUTY", "FASHION"],
    contentTypes: ["TALKING_HEAD", "UNBOXING", "TESTIMONIAL"],
    basePrice: 6000,
    bio: "صانعة محتوى تجميل وعناية بالبشرة من تيزي وزو. أشتغل مع ماركات التجميل الجزائرية منذ 2022، وأتقن الفيديوهات القصيرة بنمط الحديث أمام الكاميرا وفتح المنتجات.",
    instagramUrl: "https://instagram.com/amina.beauty.dz",
    tiktokUrl: "https://tiktok.com/@amina.beauty",
    verificationStatus: "VERIFIED",
    portfolio: [
      { title: "روتين العناية الصباحي — سيروم طبيعي" },
      { title: "فتح علبة مجموعة مكياج صيفية" },
      { title: "تجربة أحمر شفاه طويل الثبات" },
    ],
  },
  {
    email: "youcef@demo.dz",
    displayName: "يوسف حمداني",
    gender: "MALE",
    birthYear: 1996,
    wilayaId: 16,
    languages: ["ARABIC", "FRENCH", "ENGLISH"],
    niches: ["TECH", "APPS", "EDUCATION"],
    contentTypes: ["VOICEOVER", "TUTORIAL"],
    basePrice: 8000,
    bio: "مراجع تقني من الجزائر العاصمة متخصص في الإلكترونيات والتطبيقات. فيديوهات شرح واضحة بتعليق صوتي احترافي ومونتاج نظيف.",
    instagramUrl: "https://instagram.com/youcef.tech.dz",
    tiktokUrl: "https://tiktok.com/@youcef.tech",
    verificationStatus: "VERIFIED",
    portfolio: [
      { title: "مراجعة سماعات لاسلكية بأقل من 5000 دج" },
      { title: "أفضل 5 تطبيقات جزائرية للدراسة" },
      { title: "شرح تثبيت تطبيق بنكي خطوة بخطوة" },
    ],
  },
  {
    email: "lila@demo.dz",
    displayName: "ليلى مزيان",
    gender: "FEMALE",
    birthYear: 2000,
    wilayaId: 31,
    languages: ["DARIJA", "ARABIC"],
    niches: ["FOOD", "HOME"],
    contentTypes: ["TALKING_HEAD", "SKIT"],
    basePrice: 5000,
    bio: "طباخة وصانعة محتوى من وهران. وصفات سريعة بأدوات بسيطة، ومشاهد تمثيلية خفيفة عن الحياة اليومية الجزائرية.",
    tiktokUrl: "https://tiktok.com/@lila.cuisine",
    verificationStatus: "VERIFIED",
    portfolio: [
      { title: "طبق كسكسي سريع في 15 دقيقة" },
      { title: "تنظيم المطبخ بأفكار بسيطة" },
    ],
  },
  {
    email: "riad@demo.dz",
    displayName: "رياض بوعلام",
    gender: "MALE",
    birthYear: 1995,
    wilayaId: 19,
    languages: ["DARIJA", "KABYLE"],
    niches: ["SPORT", "CARS"],
    contentTypes: ["VOICEOVER", "SKIT"],
    basePrice: 5500,
    bio: "من سطيف، متخصص في فيديوهات السيارات والرياضة. تعليق صوتي بالدارجة، ولقطات ديناميكية للسيارات والملعب.",
    verificationStatus: "VERIFIED",
    portfolio: [
      { title: "قيادة تجريبية — سيارة اقتصادية جديدة" },
      { title: "روتين تمارين منزلية بدون أدوات" },
    ],
  },
  {
    email: "sara@demo.dz",
    displayName: "سارة عياش",
    gender: "FEMALE",
    birthYear: 2001,
    wilayaId: 25,
    languages: ["DARIJA", "ARABIC", "FRENCH"],
    niches: ["FASHION", "KIDS", "BEAUTY"],
    contentTypes: ["TESTIMONIAL", "SKIT", "TALKING_HEAD"],
    basePrice: 4500,
    bio: "صانعة محتوى أزياء من قسنطينة، أسلوب مرح وقريب من الجمهور، مع تجربة في محتوى الأطفال والأمهات.",
    verificationStatus: "PENDING",
    portfolio: [{ title: "تنسيق إطلالات مدرسية بميزانية صغيرة" }],
  },
];

const BRAND_SPECS: {
  email: string;
  companyName: string;
  wilayaId: number;
  industry: CreatorSpec["niches"][number];
  description: string;
  website?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  verificationStatus: "PENDING" | "VERIFIED";
}[] = [
  {
    email: "brand@dztech.dz",
    companyName: "DzTech Store",
    wilayaId: 16,
    industry: "TECH",
    description: "متجر إلكترونيات جزائري متخصص في السماعات والملحقات الذكية، توصيل لكل الولايات.",
    website: "https://dztech.store",
    instagramUrl: "https://instagram.com/dztech.store",
    facebookUrl: "https://facebook.com/dztechstore",
    verificationStatus: "VERIFIED",
  },
  {
    email: "brand@yasminebeauty.dz",
    companyName: "Yasmine Beauty",
    wilayaId: 31,
    industry: "BEAUTY",
    description: "علامة جزائرية للعناية بالبشرة الطبيعية، مصنوعة محلياً بمكونات طبيعية 100%.",
    instagramUrl: "https://instagram.com/yasmine.beauty.dz",
    verificationStatus: "VERIFIED",
  },
  {
    email: "brand@cuisinedz.dz",
    companyName: "Cuisine Dz",
    wilayaId: 25,
    industry: "FOOD",
    description: "متجر أدوات مطبخ ومستلزمات الطبخ الحديثة، بما فيها المقالي الهوائية.",
    verificationStatus: "PENDING",
  },
];

async function seedDemoData() {
  const alreadySeeded = await db.user.findFirst({
    where: { email: "amina@demo.dz" },
  });
  if (alreadySeeded) {
    console.log("Demo data already present — skipping demo seed.");
    return;
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const settings = await db.platformSetting.findUniqueOrThrow({
    where: { id: "main" },
  });

  // ── Creators ────────────────────────────────────────────────────────────
  const creators: Record<string, { userId: string; profileId: string }> = {};
  for (const spec of CREATOR_SPECS) {
    const user = await db.user.create({
      data: {
        email: spec.email,
        passwordHash,
        role: "CREATOR",
        emailVerifiedAt: now(),
        locale: "ar",
        phone: `0${5 + (spec.wilayaId % 3)}${(spec.wilayaId + 10000000).toString().slice(0, 8)}`,
        creatorProfile: {
          create: {
            displayName: spec.displayName,
            gender: spec.gender,
            birthYear: spec.birthYear,
            wilayaId: spec.wilayaId,
            languages: spec.languages,
            niches: spec.niches,
            contentTypes: spec.contentTypes,
            basePrice: spec.basePrice,
            bio: spec.bio,
            instagramUrl: spec.instagramUrl,
            tiktokUrl: spec.tiktokUrl,
            verificationStatus: spec.verificationStatus,
          },
        },
      },
      include: { creatorProfile: true },
    });
    const profileId = user.creatorProfile!.id;
    creators[spec.email] = { userId: user.id, profileId };

    await db.portfolioItem.createMany({
      data: spec.portfolio.map((item, index) => ({
        creatorProfileId: profileId,
        videoKey: `demo/portfolio/${spec.email.split("@")[0]}/v${index + 1}.mp4`,
        thumbnailKey: `demo/portfolio/${spec.email.split("@")[0]}/t${index + 1}.jpg`,
        title: item.title,
        order: index,
      })),
    });
  }

  // Payout methods for the verified creators
  await db.payoutMethod.createMany({
    data: [
      {
        creatorProfileId: creators["amina@demo.dz"].profileId,
        type: "CCP",
        fullName: "أمينة بلقاسم",
        ccpNumber: "0012345678",
        ccpKey: "45",
        isDefault: true,
      },
      {
        creatorProfileId: creators["youcef@demo.dz"].profileId,
        type: "BARIDIMOB_RIP",
        fullName: "يوسف حمداني",
        rip: "00799990001122334455",
        isDefault: true,
      },
      {
        creatorProfileId: creators["lila@demo.dz"].profileId,
        type: "CCP",
        fullName: "ليلى مزيان",
        ccpNumber: "0021987654",
        ccpKey: "12",
        isDefault: true,
      },
      {
        creatorProfileId: creators["riad@demo.dz"].profileId,
        type: "BARIDIMOB_RIP",
        fullName: "رياض بوعلام",
        rip: "00712345678901234567",
        isDefault: true,
      },
    ],
  });

  // ── Brands ──────────────────────────────────────────────────────────────
  const brands: Record<string, { userId: string; profileId: string }> = {};
  for (const spec of BRAND_SPECS) {
    const user = await db.user.create({
      data: {
        email: spec.email,
        passwordHash,
        role: "BRAND",
        emailVerifiedAt: now(),
        locale: "ar",
        phone: `0${6 + (spec.wilayaId % 2)}${(spec.wilayaId + 20000000).toString().slice(0, 8)}`,
        brandProfile: {
          create: {
            companyName: spec.companyName,
            wilayaId: spec.wilayaId,
            industry: spec.industry,
            description: spec.description,
            website: spec.website,
            instagramUrl: spec.instagramUrl,
            facebookUrl: spec.facebookUrl,
            verificationStatus: spec.verificationStatus,
          },
        },
      },
      include: { brandProfile: true },
    });
    brands[spec.email] = { userId: user.id, profileId: user.brandProfile!.id };
  }

  // ── Briefs ──────────────────────────────────────────────────────────────
  const briefDzSound = await db.brief.create({
    data: {
      brandProfileId: brands["brand@dztech.dz"].profileId,
      title: "إعلان سماعات DzSound Pro اللاسلكية",
      productName: "سماعات DzSound Pro",
      productDescription:
        "سماعات بلوتوث بعزل ضجيج نشط وبطارية تدوم 30 ساعة، منتج محلي بضمان سنة كاملة.",
      productUrl: "https://dztech.store/dzsound-pro",
      deliverables:
        "فيديو قصير بنمط فتح العلبة ثم تجربة السماعات في الحياة اليومية (المترو، الجامعة، الرياضة)، مع الحديث عن عزل الضجيج والبطارية.",
      videoCount: 2,
      durationSeconds: 30,
      aspectRatio: "VERTICAL_9_16",
      languages: ["DARIJA", "ARABIC", "FRENCH"],
      niches: ["TECH", "APPS"],
      creatorGender: "ANY",
      wilayaIds: [],
      budgetPerVideo: 8000,
      shipsProduct: true,
      referenceLinks: ["https://youtube.com/watch?v=example-ad-ref"],
      deadlineDays: 10,
      maxCreators: 2,
      status: "OPEN",
    },
  });

  const briefSerum = await db.brief.create({
    data: {
      brandProfileId: brands["brand@yasminebeauty.dz"].profileId,
      title: "إعلان سيروم Yasmine Glow للعناية بالبشرة",
      productName: "سيروم Yasmine Glow",
      productDescription:
        "سيروم فيتامين C طبيعي 100% مصنوع في الجزائر، يوحّد لون البشرة ويقلل البقع خلال 4 أسابيع.",
      deliverables:
        "فيديو تجربة حقيقية (Testimonial) بنتيجة قبل/بعد مع روتين الاستخدام مساءً، أسلوب صادق وواقعي وليس إعلان مبالغ فيه.",
      videoCount: 1,
      durationSeconds: 30,
      aspectRatio: "VERTICAL_9_16",
      languages: ["DARIJA", "ARABIC"],
      niches: ["BEAUTY"],
      creatorGender: "FEMALE",
      wilayaIds: [],
      budgetPerVideo: 6500,
      shipsProduct: true,
      referenceLinks: [],
      deadlineDays: 7,
      maxCreators: 1,
      status: "OPEN",
    },
  });

  const briefAirFryer = await db.brief.create({
    data: {
      brandProfileId: brands["brand@cuisinedz.dz"].profileId,
      title: "وصفة سريعة بالمقلاة الهوائية Air Fryer",
      productName: "مقلاة هوائية Cuisine Dz 5 لتر",
      productDescription:
        "مقلاة هوائية 5 لتر بشاشة لمس و8 برامج جاهزة، طبخ صحي بدون زيت.",
      deliverables:
        "فيديو وصفة كاملة (بطاطا مقرمشة مثلاً) من البداية للنهاية بأسلوب حيوي وسريع، مع إظهار سهولة الاستخدام والتنظيف.",
      videoCount: 1,
      durationSeconds: 15,
      aspectRatio: "VERTICAL_9_16",
      languages: ["DARIJA"],
      niches: ["FOOD", "HOME"],
      creatorGender: "ANY",
      wilayaIds: [],
      budgetPerVideo: 5000,
      shipsProduct: true,
      referenceLinks: [],
      deadlineDays: 5,
      maxCreators: 1,
      status: "OPEN",
    },
  });

  await db.brief.create({
    data: {
      brandProfileId: brands["brand@dztech.dz"].profileId,
      title: "ترويج تطبيق DzRide للنقل الحضري",
      productName: "تطبيق DzRide",
      productDescription:
        "تطبيق جزائري لحجز سيارات الأجرة في المدن الكبرى بأسعار واضحة وبدون تفاوض.",
      deliverables:
        "فيديو يوضح تجربة طلب سيارة عبر التطبيق من فتح التطبيق حتى الوصول، بنمط Skit كوميدي قصير.",
      videoCount: 1,
      durationSeconds: 30,
      aspectRatio: "VERTICAL_9_16",
      languages: ["DARIJA", "FRENCH"],
      niches: ["APPS"],
      creatorGender: "ANY",
      wilayaIds: [16, 31, 25],
      budgetPerVideo: 9000,
      shipsProduct: false,
      referenceLinks: [],
      deadlineDays: 8,
      maxCreators: 1,
      status: "CLOSED",
    },
  });

  // ── Applications ────────────────────────────────────────────────────────
  await db.application.createMany({
    data: [
      {
        briefId: briefDzSound.id,
        creatorProfileId: creators["youcef@demo.dz"].profileId,
        message:
          "مرحباً، أنا يوسف متخصص في مراجعات التقنية، شوفوا مراجعتي الأخيرة للسماعات. أعرف كيف أبرز نقاط المنتج التقنية بلغة بسيطة يفهمها الجميع.",
        proposedPrice: 8000,
        status: "ACCEPTED",
        createdAt: daysAgo(12),
      },
      {
        briefId: briefDzSound.id,
        creatorProfileId: creators["amina@demo.dz"].profileId,
        message: "السلام عليكم، أستطيع دمج المنتج في روتين يومي واقعي. تفضّلوا بورتفوليوي.",
        proposedPrice: 7500,
        status: "PENDING",
        createdAt: daysAgo(6),
      },
      {
        briefId: briefSerum.id,
        creatorProfileId: creators["lila@demo.dz"].profileId,
        message: "أحب منتجات العناية الطبيعية، وسأصور تجربة حقيقية لمدة أسبوع مع النتائج.",
        proposedPrice: 6500,
        status: "PENDING",
        createdAt: daysAgo(3),
      },
      {
        briefId: briefSerum.id,
        creatorProfileId: creators["riad@demo.dz"].profileId,
        message: "أقدّم على هذا الطلب.",
        proposedPrice: 7000,
        status: "REJECTED",
        createdAt: daysAgo(3),
      },
      {
        briefId: briefAirFryer.id,
        creatorProfileId: creators["sara@demo.dz"].profileId,
        message: "مرحباً، أنا سارة من قسنطينة، طبخ الوصفات السريعة هو تخصصي!",
        proposedPrice: 5000,
        status: "PENDING",
        createdAt: daysAgo(1),
      },
    ],
  });

  // ── Invitation (pending) ─────────────────────────────────────────────────
  await db.invitation.create({
    data: {
      briefId: briefSerum.id,
      creatorProfileId: creators["amina@demo.dz"].profileId,
      message:
        "أمينة، عجبنا بورتفوليوه في التجميل ونتمنى التعاون معك في إعلان السيروم الجديد. ما رأيك؟",
      status: "PENDING",
      createdAt: daysAgo(2),
    },
  });

  // ── Orders (several states, fully consistent ledger) ─────────────────────

  async function createOrder(opts: {
    code?: string;
    briefId: string | null;
    brand: { userId: string; profileId: string };
    creator: { userId: string; profileId: string };
    title: string;
    requirements: string;
    pricePerVideo: number;
    videoCount: number;
    status: OrderStatus;
    createdAt: Date;
    dueAt?: Date | null;
    shippingCompany?: string;
    trackingNumber?: string;
    submittedAt?: Date | null;
    approvedAt?: Date | null;
    autoApproveAt?: Date | null;
    payment: {
      checkoutId: string;
      status: "PENDING" | "PAID";
      method?: "EDAHABIA" | "CIB";
      at?: Date;
    };
    history: {
      from: OrderStatus | null;
      to: OrderStatus;
      actorUserId: string | null;
      note?: string;
      at: Date;
    }[];
    ledger?: "funding" | "funding+completion";
    submission?: { version: number; status: "PENDING_REVIEW" | "APPROVED"; note?: string; at: Date };
    review?: { rating: number; comment: string; at: Date };
    onCompletedCreator?: string; // creator profile id to bump aggregates
  }) {
    const amounts = calcOrderAmounts({
      pricePerVideo: opts.pricePerVideo,
      videoCount: opts.videoCount,
      brandFeePercent: settings.brandFeePercent,
      creatorCommissionPercent: settings.creatorCommissionPercent,
    });

    const order = await db.order.create({
      data: {
        code: opts.code ?? generateOrderCode(),
        briefId: opts.briefId,
        brandProfileId: opts.brand.profileId,
        creatorProfileId: opts.creator.profileId,
        title: opts.title,
        requirements: opts.requirements,
        videoCount: opts.videoCount,
        pricePerVideo: opts.pricePerVideo,
        subtotal: amounts.subtotal,
        brandFee: amounts.brandFee,
        platformCommission: amounts.platformCommission,
        creatorEarnings: amounts.creatorEarnings,
        total: amounts.total,
        brandFeePercent: settings.brandFeePercent,
        creatorCommissionPercent: settings.creatorCommissionPercent,
        status: opts.status,
        dueAt: opts.dueAt ?? null,
        shippingCompany: opts.shippingCompany ?? null,
        trackingNumber: opts.trackingNumber ?? null,
        submittedAt: opts.submittedAt ?? null,
        approvedAt: opts.approvedAt ?? null,
        autoApproveAt: opts.autoApproveAt ?? null,
        createdAt: opts.createdAt,
        payments: {
          create: {
            provider: "CHARGILY",
            providerCheckoutId: opts.payment.checkoutId,
            amount: amounts.total,
            status: opts.payment.status,
            paymentMethod: opts.payment.method ?? null,
            paidAt: opts.payment.status === "PAID" ? (opts.payment.at ?? opts.createdAt) : null,
            rawPayload: { seeded: true },
            createdAt: opts.createdAt,
          },
        },
        statusHistory: {
          create: opts.history.map((h) => ({
            fromStatus: h.from,
            toStatus: h.to,
            actorUserId: h.actorUserId,
            note: h.note ?? null,
            createdAt: h.at,
          })),
        },
      },
    });

    if (opts.ledger === "funding" || opts.ledger === "funding+completion") {
      const funding = ledgerEntriesForOrderFunding({
        id: order.id,
        code: order.code,
        total: amounts.total,
      });
      await db.ledgerEntry.createMany({
        data: funding.map((e) => ({
          account: e.account,
          orderId: order.id,
          amount: e.amount,
          description: e.description,
          createdAt: opts.payment.at ?? opts.createdAt,
        })),
      });
    }

    if (opts.ledger === "funding+completion") {
      const completion = ledgerEntriesForOrderCompletion({
        id: order.id,
        code: order.code,
        creatorProfileId: opts.creator.profileId,
        creatorEarnings: amounts.creatorEarnings,
        brandFee: amounts.brandFee,
        platformCommission: amounts.platformCommission,
      });
      await db.ledgerEntry.createMany({
        data: completion.map((e) => ({
          account: e.account,
          creatorProfileId: e.creatorProfileId ?? null,
          orderId: order.id,
          amount: e.amount,
          description: e.description,
          createdAt: opts.approvedAt ?? opts.createdAt,
        })),
      });
    }

    if (opts.submission) {
      const slug = crypto.randomUUID();
      await db.submission.create({
        data: {
          orderId: order.id,
          version: opts.submission.version,
          videoKey: `orders/${order.id}/submissions/v${opts.submission.version}/${slug}.mp4`,
          previewKey: `orders/${order.id}/previews/v${opts.submission.version}/${slug}.mp4`,
          thumbnailKey: `orders/${order.id}/thumbnails/v${opts.submission.version}/${slug}.jpg`,
          note: opts.submission.note ?? null,
          status: opts.submission.status,
          processingStatus: "READY",
          createdAt: opts.submission.at,
        },
      });
    }

    if (opts.review) {
      await db.review.create({
        data: {
          orderId: order.id,
          brandProfileId: opts.brand.profileId,
          creatorProfileId: opts.creator.profileId,
          rating: opts.review.rating,
          comment: opts.review.comment,
          createdAt: opts.review.at,
        },
      });
      if (opts.onCompletedCreator) {
        await db.creatorProfile.update({
          where: { id: opts.onCompletedCreator },
          data: {
            completedOrders: { increment: 1 },
            ratingCount: { increment: 1 },
            ratingAvg: opts.review.rating,
          },
        });
      }
    }

    return order;
  }

  const youcef = creators["youcef@demo.dz"];
  const amina = creators["amina@demo.dz"];
  const lila = creators["lila@demo.dz"];
  const riad = creators["riad@demo.dz"];
  const dztech = brands["brand@dztech.dz"];
  const yasmine = brands["brand@yasminebeauty.dz"];

  // O1 — IN_PROGRESS (product shipped, received, being produced)
  await createOrder({
    briefId: briefDzSound.id,
    brand: dztech,
    creator: youcef,
    title: "إعلان سماعات DzSound Pro اللاسلكية — يوسف حمداني",
    requirements:
      "فيديوهان بنمط فتح العلبة ثم الاستخدام اليومي. إبراز عزل الضجيج والبطارية (30 ساعة). أسلوب بسيط وواقعي بالدارجة أو العربية.",
    pricePerVideo: 8000,
    videoCount: 2,
    status: "IN_PROGRESS",
    createdAt: daysAgo(11),
    dueAt: daysFromNow(4),
    shippingCompany: "Yalidine",
    trackingNumber: "15-246810-12",
    payment: { checkoutId: "co_demo_seed_1", status: "PAID", method: "EDAHABIA", at: daysAgo(10) },
    history: [
      { from: null, to: "PENDING_PAYMENT", actorUserId: dztech.userId, at: daysAgo(11), note: "Order created" },
      { from: "PENDING_PAYMENT", to: "FUNDED", actorUserId: null, at: daysAgo(10), note: "Payment confirmed (Chargily)" },
      { from: "FUNDED", to: "AWAITING_SHIPMENT", actorUserId: dztech.userId, at: daysAgo(10), note: "Product shipped via Yalidine" },
      { from: "AWAITING_SHIPMENT", to: "IN_PROGRESS", actorUserId: youcef.userId, at: daysAgo(8), note: "Creator confirmed product receipt" },
    ],
    ledger: "funding",
  });

  // O2 — SUBMITTED (awaiting brand review, auto-approve in 5 days)
  await createOrder({
    briefId: briefSerum.id,
    brand: yasmine,
    creator: amina,
    title: "إعلان سيروم Yasmine Glow — أمينة بلقاسم",
    requirements:
      "فيديو تجربة حقيقية (Testimonial): روتين مسائي مع النتائج بعد 4 أسابيع. أسلوب صادق وغير مبالغ فيه، بالدارجة.",
    pricePerVideo: 6500,
    videoCount: 1,
    status: "SUBMITTED",
    createdAt: daysAgo(9),
    dueAt: daysAgo(1),
    submittedAt: daysAgo(1),
    autoApproveAt: daysFromNow(4),
    payment: { checkoutId: "co_demo_seed_2", status: "PAID", method: "CIB", at: daysAgo(9) },
    history: [
      { from: null, to: "PENDING_PAYMENT", actorUserId: yasmine.userId, at: daysAgo(9), note: "Order created" },
      { from: "PENDING_PAYMENT", to: "FUNDED", actorUserId: null, at: daysAgo(9), note: "Payment confirmed (Chargily)" },
      { from: "FUNDED", to: "AWAITING_SHIPMENT", actorUserId: yasmine.userId, at: daysAgo(9), note: "Product shipped via Algérie Poste" },
      { from: "AWAITING_SHIPMENT", to: "IN_PROGRESS", actorUserId: amina.userId, at: daysAgo(7), note: "Creator confirmed product receipt" },
      { from: "IN_PROGRESS", to: "SUBMITTED", actorUserId: amina.userId, at: daysAgo(1), note: "Version 1 submitted" },
    ],
    ledger: "funding",
    submission: {
      version: 1,
      status: "PENDING_REVIEW",
      note: "هذه النسخة الأولى، روتين مسائي كامل مع النتائج. بانتظار ملاحظاتكم.",
      at: daysAgo(1),
    },
  });

  // O3 — COMPLETED (direct hire, fully released to creator + platform revenue)
  await createOrder({
    briefId: null,
    brand: yasmine,
    creator: lila,
    title: "طلب مباشر: وصفة حلويات شرقية بمكونات Yasmine",
    requirements:
      "فيديو وصفة حلوى سريعة بمكونات الماركة، 30 ثانية عمودية، بالدارجة، مع إبراز سهولة التحضير.",
    pricePerVideo: 6000,
    videoCount: 1,
    status: "COMPLETED",
    createdAt: daysAgo(20),
    dueAt: daysAgo(13),
    submittedAt: daysAgo(14),
    approvedAt: daysAgo(13),
    payment: { checkoutId: "co_demo_seed_3", status: "PAID", method: "EDAHABIA", at: daysAgo(19) },
    history: [
      { from: null, to: "PENDING_PAYMENT", actorUserId: yasmine.userId, at: daysAgo(20), note: "Direct hire order created" },
      { from: "PENDING_PAYMENT", to: "FUNDED", actorUserId: null, at: daysAgo(19), note: "Payment confirmed (Chargily)" },
      { from: "FUNDED", to: "IN_PROGRESS", actorUserId: lila.userId, at: daysAgo(19), note: "No shipping required" },
      { from: "IN_PROGRESS", to: "SUBMITTED", actorUserId: lila.userId, at: daysAgo(14), note: "Version 1 submitted" },
      { from: "SUBMITTED", to: "APPROVED", actorUserId: yasmine.userId, at: daysAgo(13), note: "Approved by brand" },
      { from: "APPROVED", to: "COMPLETED", actorUserId: null, at: daysAgo(13), note: "Earnings released to creator" },
    ],
    ledger: "funding+completion",
    submission: {
      version: 1,
      status: "APPROVED",
      note: "وصفة حلوة سريعة جاهزة، 30 ثانية.",
      at: daysAgo(14),
    },
    review: {
      rating: 5,
      comment: "احترافية عالية والتسليم قبل الموعد. الفيديو جاء أفضل من التوقعات، شكراً ليلى!",
      at: daysAgo(12),
    },
    onCompletedCreator: lila.profileId,
  });

  // O4 — PENDING_PAYMENT (brand hasn't paid yet)
  await createOrder({
    briefId: null,
    brand: dztech,
    creator: riad,
    title: "طلب مباشر: مراجعة حقيبة رياضية DzGear",
    requirements:
      "فيديو مراجعة حقيبة رياضية مقاومة للماء، 30 ثانية، بأسلوب حيوي مع لقطات الملعب.",
    pricePerVideo: 5500,
    videoCount: 1,
    status: "PENDING_PAYMENT",
    createdAt: daysAgo(2),
    dueAt: daysFromNow(9),
    payment: { checkoutId: "co_demo_seed_4", status: "PENDING" },
    history: [
      { from: null, to: "PENDING_PAYMENT", actorUserId: dztech.userId, at: daysAgo(2), note: "Direct hire order created" },
    ],
  });

  // O5 — AWAITING_SHIPMENT (paid, brand must ship the product)
  await createOrder({
    briefId: null,
    brand: dztech,
    creator: amina,
    title: "طلب مباشر: فيديو إعلاني لمجموعة ملحقات الهاتف",
    requirements:
      "فيديو 15 ثانية يعرض مجموعة ملحقات (غلاف، شاحن سريع، سلك مضفر) بأسلوب عصري سريع الإيقاع.",
    pricePerVideo: 7500,
    videoCount: 1,
    status: "AWAITING_SHIPMENT",
    createdAt: daysAgo(4),
    dueAt: daysFromNow(6),
    payment: { checkoutId: "co_demo_seed_5", status: "PAID", method: "CIB", at: daysAgo(4) },
    history: [
      { from: null, to: "PENDING_PAYMENT", actorUserId: dztech.userId, at: daysAgo(4), note: "Direct hire order created" },
      { from: "PENDING_PAYMENT", to: "FUNDED", actorUserId: null, at: daysAgo(4), note: "Payment confirmed (Chargily)" },
      { from: "FUNDED", to: "AWAITING_SHIPMENT", actorUserId: dztech.userId, at: daysAgo(4), note: "Product must be shipped" },
    ],
    ledger: "funding",
  });

  console.log("Seeded demo data: 5 creators, 3 brands, 4 briefs, 5 orders, applications, invitation, ledger entries.");
  console.log(`  Creator/brand demo login password: ${DEMO_PASSWORD}`);

  await seedProgramsDemoData(creators, brands);
}

/**
 * Trybe-style demo programs: two performance programs with funded balances,
 * members with promo codes, confirmed sales (ledger-consistent) and sample
 * requests — so the leaderboard, dashboards and wallets show real data.
 */
async function seedProgramsDemoData(
  creators: Record<string, { userId: string; profileId: string }>,
  brands: Record<string, { userId: string; profileId: string }>,
) {
  const alreadySeeded = await db.program.findFirst({
    where: { title: { contains: "ياسمين" } },
  });
  if (alreadySeeded) {
    console.log("Demo programs already present — skipping.");
    return;
  }

  const amina = creators["amina@demo.dz"];
  const youcef = creators["youcef@demo.dz"];
  const riad = creators["riad@demo.dz"];
  const sara = creators["sara@demo.dz"];

  // ── Program 1: Yasmine Beauty (flat DZD per sale) ────────────────────────
  const yasmine = await db.program.create({
    data: {
      brandProfileId: brands["brand@yasminebeauty.dz"].profileId,
      title: "برنامج مبدعي ياسمين بيوتي — عمولة لكل عملية بيع",
      description:
        "انضم لبرنامج ياسمين بيوتي واربح عمولة على كل عملية بيع تتم برمزك الترويجي. سيروم العناية بالبشرة الأكثر مبيعًا في الجزائر.",
      guidelines:
        "فيديوهات عمودية 15-30 ثانية بالدارجة أو العربية، اعرضي المنتج في أول 3 ثوان، اذكري الرمز الترويجي شفهيًا وفي النص. بدون ادعاءات طبية.",
      niche: "BEAUTY",
      commissionType: "FLAT_PER_SALE",
      commissionValue: 400,
      platformCommissionPercent: 10,
      offersSamples: true,
      status: "OPEN",
      products: {
        create: [
          { name: "سيروم الياسمين 30 مل", price: 3500, description: "سيروم عناية ليلي بزيت الأرغان" },
          { name: "كريم النهار SPF30", price: 2900, description: "مرطب نهاري بحماية شمسية" },
        ],
      },
    },
    include: { products: true },
  });
  await db.conversation.create({
    data: {
      type: "PROGRAM",
      programId: yasmine.id,
      participants: { create: [{ userId: brands["brand@yasminebeauty.dz"].userId }] },
    },
  });

  // Top-up 30 000 DA with balanced ledger entries.
  const yasmineTopup = 30000;
  for (const e of ledgerEntriesForProgramTopup(
    { id: yasmine.id, title: yasmine.title },
    yasmineTopup,
  )) {
    await db.ledgerEntry.create({ data: { ...e, programId: yasmine.id } });
  }

  const yasmineMembers = [
    { creator: amina, promoCode: "AMN74K" },
    { creator: youcef, promoCode: "YCF85D" },
    { creator: sara, promoCode: "SRA92M" },
  ];
  await db.programMember.createMany({
    data: yasmineMembers.map((m) => ({
      programId: yasmine.id,
      creatorProfileId: m.creator.profileId,
      promoCode: m.promoCode,
      joinedAt: daysAgo(9),
    })),
  });
  for (const m of yasmineMembers) {
    await db.conversationParticipant.create({
      data: {
        conversation: { connect: { programId: yasmine.id } },
        user: { connect: { id: m.creator.userId } },
      },
    });
  }

  // Sales: 7 confirmed sales across members over the last 10 days.
  const yasmineSales: { member: (typeof yasmineMembers)[number]; qty: number; saleAmount: number; productId: string; days: number }[] = [
    { member: yasmineMembers[0], qty: 1, saleAmount: 3500, productId: yasmine.products[0].id, days: 9 },
    { member: yasmineMembers[0], qty: 2, saleAmount: 7000, productId: yasmine.products[0].id, days: 6 },
    { member: yasmineMembers[0], qty: 1, saleAmount: 2900, productId: yasmine.products[1].id, days: 3 },
    { member: yasmineMembers[1], qty: 1, saleAmount: 3500, productId: yasmine.products[0].id, days: 7 },
    { member: yasmineMembers[1], qty: 1, saleAmount: 3500, productId: yasmine.products[0].id, days: 2 },
    { member: yasmineMembers[2], qty: 3, saleAmount: 8700, productId: yasmine.products[0].id, days: 4 },
    { member: yasmineMembers[2], qty: 1, saleAmount: 2900, productId: yasmine.products[1].id, days: 1 },
  ];
  let yasminePaid = 0;
  for (const sale of yasmineSales) {
    const breakdown = calcProgramCommission(
      {
        commissionType: yasmine.commissionType,
        commissionValue: yasmine.commissionValue,
        platformCommissionPercent: yasmine.platformCommissionPercent,
      },
      sale.saleAmount,
      sale.qty,
    );
    for (const e of ledgerEntriesForProgramSale({
      program: { id: yasmine.id, title: yasmine.title },
      creatorProfileId: sale.member.creator.profileId,
      creatorNet: breakdown.creatorNet,
      platformFee: breakdown.platformFee,
      promoCode: sale.member.promoCode,
    })) {
      await db.ledgerEntry.create({
        data: {
          ...e,
          programId: yasmine.id,
          creatorProfileId: e.creatorProfileId ?? sale.member.creator.profileId,
        },
      });
    }
    await db.programSale.create({
      data: {
        programId: yasmine.id,
        creatorProfileId: sale.member.creator.profileId,
        productId: sale.productId,
        quantity: sale.qty,
        saleAmount: sale.saleAmount,
        commission: breakdown.commission,
        platformFee: breakdown.platformFee,
        creatorNet: breakdown.creatorNet,
        promoCode: sale.member.promoCode,
        createdAt: daysAgo(sale.days),
        confirmedByUserId: brands["brand@yasminebeauty.dz"].userId,
      },
    });
    yasminePaid += breakdown.commission;
  }
  await db.program.update({
    where: { id: yasmine.id },
    data: { depositedTotal: yasmineTopup, commissionsPaidTotal: yasminePaid },
  });

  // Sample request from Amina (pending).
  await db.sampleRequest.create({
    data: {
      programId: yasmine.id,
      creatorProfileId: amina.profileId,
      productId: yasmine.products[0].id,
      fullName: "أمينة بلقاسم",
      phone: "0551123456",
      wilayaId: 16,
      addressNote: "حي 1200 مسكن، عمارة B، الجزائر الوسطى",
      status: "REQUESTED",
      createdAt: daysAgo(1),
    },
  });

  // ── Program 2: DzTech (percent of sale) ──────────────────────────────────
  const dztech = await db.program.create({
    data: {
      brandProfileId: brands["brand@dztech.dz"].profileId,
      title: "برنامج DzTech للإبداع — 8% من كل عملية بيع",
      description:
        "سماعات DzTech الذكية تبحث عن مبدعين. اربح 8% من قيمة كل طلب يتم برمزك الترويجي.",
      guidelines:
        "فيديوهات UNBOXING بالدارجة أو الفرنسية، أظهر جودة الصوت والتطبيق، الرمز في الوصف. بدون موسيقى محمية بحقوق.",
      niche: "TECH",
      commissionType: "PERCENT_OF_PRODUCT",
      commissionValue: 8,
      platformCommissionPercent: 10,
      offersSamples: true,
      status: "OPEN",
      products: {
        create: [
          { name: "سماعات DzTech Buds Pro", price: 7900, description: "عزل ضجيج ANC + 30 ساعة بطارية" },
        ],
      },
    },
    include: { products: true },
  });
  await db.conversation.create({
    data: {
      type: "PROGRAM",
      programId: dztech.id,
      participants: { create: [{ userId: brands["brand@dztech.dz"].userId }] },
    },
  });

  const dztechTopup = 15000;
  for (const e of ledgerEntriesForProgramTopup(
    { id: dztech.id, title: dztech.title },
    dztechTopup,
  )) {
    await db.ledgerEntry.create({ data: { ...e, programId: dztech.id } });
  }

  const dztechMembers = [
    { creator: riad, promoCode: "RAD63P" },
    { creator: sara, promoCode: "SRA47T" },
  ];
  await db.programMember.createMany({
    data: dztechMembers.map((m) => ({
      programId: dztech.id,
      creatorProfileId: m.creator.profileId,
      promoCode: m.promoCode,
      joinedAt: daysAgo(5),
    })),
  });
  for (const m of dztechMembers) {
    await db.conversationParticipant.create({
      data: {
        conversation: { connect: { programId: dztech.id } },
        user: { connect: { id: m.creator.userId } },
      },
    });
  }

  const dztechSales: { member: (typeof dztechMembers)[number]; qty: number; saleAmount: number; days: number }[] = [
    { member: dztechMembers[0], qty: 1, saleAmount: 7900, days: 4 },
    { member: dztechMembers[0], qty: 1, saleAmount: 7900, days: 2 },
    { member: dztechMembers[1], qty: 1, saleAmount: 7900, days: 3 },
  ];
  let dztechPaid = 0;
  for (const sale of dztechSales) {
    const breakdown = calcProgramCommission(
      {
        commissionType: dztech.commissionType,
        commissionValue: dztech.commissionValue,
        platformCommissionPercent: dztech.platformCommissionPercent,
      },
      sale.saleAmount,
      sale.qty,
    );
    for (const e of ledgerEntriesForProgramSale({
      program: { id: dztech.id, title: dztech.title },
      creatorProfileId: sale.member.creator.profileId,
      creatorNet: breakdown.creatorNet,
      platformFee: breakdown.platformFee,
      promoCode: sale.member.promoCode,
    })) {
      await db.ledgerEntry.create({
        data: {
          ...e,
          programId: dztech.id,
          creatorProfileId: e.creatorProfileId ?? sale.member.creator.profileId,
        },
      });
    }
    await db.programSale.create({
      data: {
        programId: dztech.id,
        creatorProfileId: sale.member.creator.profileId,
        productId: dztech.products[0].id,
        quantity: sale.qty,
        saleAmount: sale.saleAmount,
        commission: breakdown.commission,
        platformFee: breakdown.platformFee,
        creatorNet: breakdown.creatorNet,
        promoCode: sale.member.promoCode,
        createdAt: daysAgo(sale.days),
        confirmedByUserId: brands["brand@dztech.dz"].userId,
      },
    });
    dztechPaid += breakdown.commission;
  }
  await db.program.update({
    where: { id: dztech.id },
    data: { depositedTotal: dztechTopup, commissionsPaidTotal: dztechPaid },
  });

  console.log(
    "Seeded demo programs: 2 programs, 5 members with promo codes, 10 confirmed sales (ledger-consistent).",
  );
}

async function main() {
  await seedPlatformSettings();
  await seedWilayas();
  await seedAdmin();
  if ((process.env.SEED_DEMO ?? "false").toLowerCase() === "true") {
    await seedDemoData();
  }
}

main()
  .then(async () => {
    console.log("Seed completed successfully.");
  })
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
