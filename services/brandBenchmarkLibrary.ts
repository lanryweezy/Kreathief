/**
 * Kreathief 100-Brand Creative Languages Production Library
 *
 * 100 independent fictional creative-production exercises spanning 10 industries
 * (10 brands each, 200 distinct text-design + motion-design challenges).
 *
 * Purpose: measure whether Kreathief understands genuinely distinct creative
 * languages (luxury fashion vs. fintech vs. gaming vs. automotive vs. African
 * telecom) rather than emitting 100 variations of one template.
 */

export type BrandBenchmarkIndustryId =
  | 'automotive'
  | 'fashion_streetwear'
  | 'beauty_personal_care'
  | 'technology_software'
  | 'banking_fintech'
  | 'food_beverage'
  | 'aviation_travel'
  | 'sports_outdoor'
  | 'entertainment_gaming'
  | 'african_brands_telecom';

export interface BrandBenchmarkIndustry {
  id: BrandBenchmarkIndustryId;
  code: string;
  label: string;
  coreTest: string;
  expectedDistinctTraits: string[];
}

export interface BrandBenchmarkBrief {
  index: number;
  id: string;
  brand: string;
  industry: BrandBenchmarkIndustryId;
  textChallenge: string;
  motionChallenge: string;
  /** Short creative-production brief suitable for feeding into Kreathief engines. */
  combinedBrief: string;
  /** Must never invent claims/rates/live news for sensitive domains. */
  strictNoInventedClaims?: boolean;
  /** Preferred visual mood keyword hint for checking cross-industry differentiation. */
  expectedToneHints: Array<'luxury' | 'qsr_promo' | 'saas_fintech' | 'cultural_event' | 'editorial_craft'>;
}

export const MASTER_TEXT_MOTION_PRODUCTION_PROMPT = `# KREATHIEF — MASTER TEXT & MOTION DESIGN PRODUCTION PROMPT

Act as an award-winning global creative director, typography specialist, motion design director, visual communication designer, brand strategist and animation engineer.

You are creating a professional advertising and motion design campaign for the supplied brand.

## 1. Understand the brand
- Brand identity, audience, visual personality, typography, colour system, logo construction, industry context, communication objectives.
- Do not confuse brand recognition with creative originality.

## 2. TEXT DESIGN PRODUCTION
- Headline hierarchy, expressive lettering, font pairing, kerning and tracking, line spacing, typographic scale, alignment systems, negative space, text masking, text layering, contrast and readability, editorial balance.
- Preserve supplied copy exactly. Do not introduce invented product claims, prices, statistics or endorsements.

## 3. MOTION DESIGN PRODUCTION
- Opening visual, camera behaviour, typography animation, object movement, layer transitions, environmental animation, timing, easing, motion blur, lighting changes, scene continuity, final brand reveal.
- Every animation must have a clear visual purpose. Avoid default transitions and repetitive movement.

## 4. CREATIVE DELIVERABLES
1. Main advertising poster.
2. Typography-led poster.
3. Product or brand hero composition.
4. Motion storyboard.
5. Opening animation.
6. Main animated sequence.
7. Kinetic typography sequence.
8. Final logo reveal.
9. 15-second advertising adaptation.
10. 30-second advertising adaptation.

## 5. EDITABILITY
Preserve independent text layers, editable vector shapes, image layers, background layers, effects, masks, animation properties, and reusable components. Do not flatten everything into one image.

## 6. FINAL QUALITY REVIEW
Verify typography, hierarchy, motion concept, transitions, brand identity, visual asset accuracy, multi-size adaptability, editability, and commercial usability.`;

export const BRAND_BENCHMARK_INDUSTRIES: Record<BrandBenchmarkIndustryId, BrandBenchmarkIndustry> = {
  automotive: {
    id: 'automotive',
    code: 'A',
    label: 'Automotive',
    coreTest: 'Precision typography, vehicle geometry, cinematic camera choreography, reflections and speed.',
    expectedDistinctTraits: ['precision grid', 'directional light', 'vehicle silhouette', 'controlled camera'],
  },
  fashion_streetwear: {
    id: 'fashion_streetwear',
    code: 'B',
    label: 'Fashion & Streetwear',
    coreTest: 'Expressive lettering, editorial art direction, fabric detail, typography and fashion-film transitions.',
    expectedDistinctTraits: ['editorial asymmetry', 'serif or grotesque scale', 'tactile material', 'fashion cut'],
  },
  beauty_personal_care: {
    id: 'beauty_personal_care',
    code: 'C',
    label: 'Beauty & Personal Care',
    coreTest: 'Product typography, macro photography, liquid physics, material rendering and premium visual restraint.',
    expectedDistinctTraits: ['refined spacing', 'glass and liquid macro', 'portrait framing', 'restrained hierarchy'],
  },
  technology_software: {
    id: 'technology_software',
    code: 'D',
    label: 'Technology & Software',
    coreTest: 'System graphics, UI motion, geometric animation, data visualisation and technology storytelling.',
    expectedDistinctTraits: ['modular grid', 'geometric system', 'clean sans/mono', 'structured motion'],
  },
  banking_fintech: {
    id: 'banking_fintech',
    code: 'E',
    label: 'Banking, Payments & Fintech',
    coreTest: 'Financial trust, motion systems, number animation, abstract security visuals and clear communication.',
    expectedDistinctTraits: ['trustworthy contrast', 'clear data hierarchy', 'ui choreography', 'zero invented rates'],
  },
  food_beverage: {
    id: 'food_beverage',
    code: 'F',
    label: 'Food, Restaurants & Beverages',
    coreTest: 'Appetising product photography, typography, food physics, packaging and advertising choreography.',
    expectedDistinctTraits: ['bold display lettering', 'warm appetite palette', 'tactile macro', 'match cuts'],
  },
  aviation_travel: {
    id: 'aviation_travel',
    code: 'G',
    label: 'Aviation, Travel & Hospitality',
    coreTest:
      'Atmospheric storytelling, destination typography, map animation, architectural transitions and travel visuals.',
    expectedDistinctTraits: ['refined travel serif', 'architectural depth', 'destination pacing', 'editorial balance'],
  },
  sports_outdoor: {
    id: 'sports_outdoor',
    code: 'H',
    label: 'Sports, Outdoor & Performance',
    coreTest: 'High-speed motion, kinetic lettering, athletic photography, outdoor environments and product accuracy.',
    expectedDistinctTraits: ['condensed display', 'speed ramps', 'dynamic contrast', 'documentary grit'],
  },
  entertainment_gaming: {
    id: 'entertainment_gaming',
    code: 'I',
    label: 'Entertainment, Gaming & Media',
    coreTest: 'Title sequences, cinematic typography, character composition, world-building and immersive transitions.',
    expectedDistinctTraits: ['title hierarchy', 'dimensional reveal', 'genre pacing', 'zero fabricated news'],
  },
  african_brands_telecom: {
    id: 'african_brands_telecom',
    code: 'J',
    label: 'African Brands, Commerce & Telecommunications',
    coreTest:
      'African visual identity, multilingual typography, fintech graphics, cultural storytelling and motion systems.',
    expectedDistinctTraits: ['regional fluency', 'confident color system', 'connected flows', 'human storytelling'],
  },
};

function makeBrief(
  index: number,
  brand: string,
  industry: BrandBenchmarkIndustryId,
  textChallenge: string,
  motionChallenge: string,
  expectedToneHints: BrandBenchmarkBrief['expectedToneHints'],
  strictNoInventedClaims = true
): BrandBenchmarkBrief {
  const slug = brand
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const id = `BB-${String(index).padStart(3, '0')}-${slug}`;
  return {
    index,
    id,
    brand,
    industry,
    textChallenge,
    motionChallenge,
    combinedBrief: `${brand} — ${textChallenge} Motion: ${motionChallenge}`,
    strictNoInventedClaims,
    expectedToneHints,
  };
}

export const BRAND_BENCHMARK_100: BrandBenchmarkBrief[] = [
  // A. Automotive (01-10)
  makeBrief(
    1,
    'Porsche',
    'automotive',
    'Create an editorial headline system expressing engineering and performance, using precision grids and restrained typography.',
    'Reveal a vehicle through a dark architectural tunnel, with a controlled 360-degree camera orbit and light travelling along its bodywork.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    2,
    'Ferrari',
    'automotive',
    'Design an expressive racing-inspired campaign poster with dramatic italic lettering, racing numbers and strong red-and-white contrast.',
    'Build a cinematic track sequence with tyre-level tracking, speed ramps and a dramatic vehicle reveal.',
    ['luxury', 'editorial_craft', 'qsr_promo']
  ),
  makeBrief(
    3,
    'Lamborghini',
    'automotive',
    'Create oversized angular typography with aggressive geometric compositions.',
    'Use mechanical unfolding, sharp cuts, dramatic shadows and a precise reveal of the vehicle silhouette.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    4,
    'Audi',
    'automotive',
    'Build a minimal, technologically sophisticated headline system with modular alignment.',
    'Transform four geometric rings into a series of architectural and automotive visual compositions.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    5,
    'Lexus',
    'automotive',
    'Design an elegant luxury campaign using delicate typography, generous spacing and sophisticated contrast.',
    'Reveal the vehicle through reflections, atmospheric lighting and slow camera movements.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    6,
    'Volvo',
    'automotive',
    'Develop a human-centred editorial design system with confident, readable typography.',
    'Build a calm cinematic sequence around Scandinavian architecture, landscape and vehicle movement.',
    ['editorial_craft', 'luxury']
  ),
  makeBrief(
    7,
    'Jeep',
    'automotive',
    'Design rugged adventure typography with tactile textures and bold outdoor editorial composition.',
    'Transition through changing terrain, dust, water and rocky landscapes while preserving vehicle geometry.',
    ['editorial_craft', 'cultural_event']
  ),
  makeBrief(
    8,
    'Land Rover',
    'automotive',
    'Create an expedition-inspired campaign with refined serif and sans-serif combinations.',
    'A continuous camera journey through wilderness, revealing the vehicle through environmental transitions.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    9,
    'Ford',
    'automotive',
    'Create a bold, accessible automotive campaign with strong typographic hierarchy.',
    'Show the transformation of an industrial manufacturing environment into a finished vehicle reveal.',
    ['editorial_craft', 'qsr_promo']
  ),
  makeBrief(
    10,
    'Hyundai',
    'automotive',
    'Create futuristic but approachable typography for a mobility campaign.',
    'Visualise a vehicle travelling through a changing urban environment with clean transitions and architectural perspective.',
    ['saas_fintech', 'editorial_craft']
  ),

  // B. Fashion & Streetwear (11-20)
  makeBrief(
    11,
    'Prada',
    'fashion_streetwear',
    'Create an intellectually provocative fashion poster with unconventional alignment and editorial typography.',
    'Use deliberate composition shifts, unexpected cropping and minimalist fashion-film choreography.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    12,
    'Versace',
    'fashion_streetwear',
    'Design maximalist typography with ornate framing and expressive composition.',
    'Animate ornamental patterns into a high-fashion editorial reveal.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    13,
    'Burberry',
    'fashion_streetwear',
    'Create a refined campaign using heritage-inspired typography and sophisticated layout.',
    'Transition through rain, fabric movement, architectural textures and cinematic fashion portraits.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    14,
    'Balenciaga',
    'fashion_streetwear',
    'Explore oversized typography, unconventional scale and experimental editorial grids.',
    'Create a surreal fashion film with abrupt scale changes, distorted perspective and controlled visual disruption.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    15,
    'Fendi',
    'fashion_streetwear',
    'Build a refined monogram-inspired typographic composition.',
    'Animate patterns and material textures into a luxury product reveal.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    16,
    'Moncler',
    'fashion_streetwear',
    'Design an outdoor luxury campaign with compact typography and strong photographic hierarchy.',
    'Move between snow, wind, fabric close-ups and dramatic mountain environments.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    17,
    'Ralph Lauren',
    'fashion_streetwear',
    'Create a heritage editorial layout with elegant serif typography.',
    'Produce a cinematic lifestyle sequence with warm natural light, horses, architecture and carefully paced cuts.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    18,
    'Calvin Klein',
    'fashion_streetwear',
    'Build a minimalist typographic campaign using oversized lettering and negative space.',
    'Use simple human movement, editorial cuts, monochrome environments and restrained typography animation.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    19,
    'H&M',
    'fashion_streetwear',
    'Design a contemporary seasonal campaign with energetic typography and modular layouts.',
    'Create rapid outfit transitions, split screens and rhythmic editorial cuts.',
    ['editorial_craft', 'qsr_promo']
  ),
  makeBrief(
    20,
    'Uniqlo',
    'fashion_streetwear',
    'Develop a functional, minimalist information-design system with disciplined typography.',
    'Show everyday clothing and people through clean match cuts and systematic visual transitions.',
    ['editorial_craft', 'saas_fintech']
  ),

  // C. Beauty & Personal Care (21-30)
  makeBrief(
    21,
    'Chanel',
    'beauty_personal_care',
    'Create an elegant black-and-white luxury editorial with precise serif typography.',
    'Reveal a perfume or fashion product through controlled shadows, reflections and sculptural camera movement.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    22,
    'Estee Lauder',
    'beauty_personal_care',
    'Design a premium skincare campaign with elegant hierarchy and subtle metallic details.',
    'Animate liquid, glass, serum droplets and product packaging in a controlled macro environment.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    23,
    'MAC Cosmetics',
    'beauty_personal_care',
    'Create bold editorial makeup typography with strong colour blocking.',
    'Use expressive makeup transformations, pigment particles and rapid editorial cuts.',
    ['editorial_craft', 'cultural_event', 'luxury']
  ),
  makeBrief(
    24,
    'Fenty Beauty',
    'beauty_personal_care',
    'Develop a confident inclusive beauty campaign with expressive typography and varied portrait compositions.',
    'Transition between different makeup looks using fluid colour and lighting changes.',
    ['editorial_craft', 'luxury']
  ),
  makeBrief(
    25,
    'Rare Beauty',
    'beauty_personal_care',
    'Create emotionally expressive, soft editorial typography.',
    'Use natural facial movement, close-up portraits and gentle colour transitions.',
    ['editorial_craft', 'luxury']
  ),
  makeBrief(
    26,
    'Sephora',
    'beauty_personal_care',
    'Build a premium retail campaign with strong promotional hierarchy and product categorisation.',
    'Introduce a sequence of product discoveries using clean transitions and modular layouts.',
    ['qsr_promo', 'luxury', 'editorial_craft']
  ),
  makeBrief(
    27,
    'NIVEA',
    'beauty_personal_care',
    'Create a clean, approachable skincare campaign using blue-and-white typography.',
    'Show cream textures, water, packaging and skin-care rituals through natural lighting.',
    ['editorial_craft', 'luxury']
  ),
  makeBrief(
    28,
    'Dove',
    'beauty_personal_care',
    'Develop a human-centred campaign with warm typography and authentic portrait layouts.',
    'Build an intimate documentary-style sequence around real people and natural expressions.',
    ['editorial_craft']
  ),
  makeBrief(
    29,
    'Olay',
    'beauty_personal_care',
    'Create a science-meets-beauty editorial layout with structured typography.',
    'Transition from abstract scientific textures to premium product macro photography.',
    ['editorial_craft', 'saas_fintech', 'luxury']
  ),
  makeBrief(
    30,
    'Maybelline',
    'beauty_personal_care',
    'Design an energetic urban beauty poster with expressive typography.',
    'Create fast-paced makeup transformations with bold typographic choreography.',
    ['editorial_craft', 'qsr_promo', 'cultural_event']
  ),

  // D. Technology & Software (31-40)
  makeBrief(
    31,
    'Google',
    'technology_software',
    'Develop a colourful, accessible information campaign with flexible typography.',
    'Animate simple geometric shapes into interconnected search, discovery and information experiences.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    32,
    'NVIDIA',
    'technology_software',
    'Create a technical editorial campaign using bold type, structured data and dark visual environments.',
    'Visualise computational processes through complex particles, layered geometry and precision camera movement.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    33,
    'Adobe',
    'technology_software',
    'Create a creative-industry campaign combining experimental typography, modular graphics and visual expression.',
    'Transform typography, photographs, illustrations and vector shapes into one continuous creative composition.',
    ['editorial_craft', 'saas_fintech']
  ),
  makeBrief(
    34,
    'Intel',
    'technology_software',
    'Develop a precise technology campaign with modular typographic arrangements.',
    'Use interconnected geometric structures to represent computing architecture and processing.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    35,
    'AMD',
    'technology_software',
    'Design a performance-oriented technology poster with sharp typography and technical grids.',
    'Animate computational geometry, energy transitions and precise product reveals.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    36,
    'Cisco',
    'technology_software',
    'Create a sophisticated enterprise communication system with structured typography.',
    'Build a network animation connecting individual nodes into a larger information architecture.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    37,
    'Oracle',
    'technology_software',
    'Develop an enterprise technology campaign with commanding typography and strong editorial hierarchy.',
    'Transform abstract information structures into an interconnected cloud architecture.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    38,
    'Salesforce',
    'technology_software',
    'Create a friendly, professional software campaign with approachable typography and modular information layouts.',
    'Animate customer data, workflows and interface elements into a cohesive business journey.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    39,
    'Lenovo',
    'technology_software',
    'Create a product-led technology campaign with strong typographic contrast.',
    'Use product rotations, interface transitions and hardware macro photography.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    40,
    'HP',
    'technology_software',
    'Design a modern technology poster using clean typography and strong product hierarchy.',
    'Transition between hardware, printing and creative-work environments with crisp visual continuity.',
    ['saas_fintech', 'editorial_craft']
  ),

  // E. Banking, Payments & Fintech (41-50)
  makeBrief(
    41,
    'Visa',
    'banking_fintech',
    'Design a modern payment campaign with bold typography and clear information hierarchy.',
    'Follow a payment journey from customer to merchant using elegant connected transitions.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    42,
    'Mastercard',
    'banking_fintech',
    'Build a campaign around geometric forms and distinctive typography.',
    'Transform overlapping circles into a visual story about connection and payment.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    43,
    'PayPal',
    'banking_fintech',
    'Create a clean financial-services campaign with accessible type and clear messaging.',
    'Animate a transaction journey using fluid interface transitions and visual confirmation states.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    44,
    'American Express',
    'banking_fintech',
    'Create a premium financial editorial with disciplined typography and a strong blue identity.',
    'Use elegant card reveals, architectural compositions and carefully timed transitions.',
    ['luxury', 'saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    45,
    'JPMorgan Chase',
    'banking_fintech',
    'Design a sophisticated institutional campaign with authoritative typography and data-led layouts.',
    'Turn complex financial information into structured animated diagrams.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    46,
    'HSBC',
    'banking_fintech',
    'Create a globally oriented financial campaign with precise grid layouts and confident typography.',
    'Connect global city environments through geometric transitions.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    47,
    'Revolut',
    'banking_fintech',
    'Develop a modern fintech campaign using expressive gradients, concise typography and modular layouts.',
    'Animate abstract financial interfaces and transitions between currencies and services without inventing exchange rates.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    48,
    'Stripe',
    'banking_fintech',
    'Build a refined developer-focused editorial system with technical typography.',
    'Visualise an online payment flow through elegant code-like geometry and structured interface transitions.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    49,
    'Monzo',
    'banking_fintech',
    'Create a friendly banking campaign with bright, accessible typographic hierarchy.',
    'Animate simple money-management scenarios using clean UI-inspired choreography.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    50,
    'Klarna',
    'banking_fintech',
    'Design a bold retail-finance campaign with expressive typography and contemporary editorial layouts.',
    'Use playful product transitions, kinetic lettering and rhythmic commerce sequences.',
    ['saas_fintech', 'qsr_promo', 'editorial_craft']
  ),

  // F. Food, Restaurants & Beverages (51-60)
  makeBrief(
    51,
    "McDonald's",
    'food_beverage',
    'Create a bold, playful food campaign with oversized typography and strong yellow-and-red composition.',
    'Animate food ingredients into a final product arrangement using satisfying match cuts.',
    ['qsr_promo', 'editorial_craft']
  ),
  makeBrief(
    52,
    'KFC',
    'food_beverage',
    'Design an appetite-driven campaign using bold display lettering, product photography and strong visual contrast.',
    'Create a dramatic fried-food macro sequence with controlled crumbs, steam and product reveals.',
    ['qsr_promo', 'editorial_craft']
  ),
  makeBrief(
    53,
    'Burger King',
    'food_beverage',
    'Develop a retro-inspired food poster using expressive lettering and warm colour relationships.',
    'Animate circular graphic elements into a burger-inspired visual composition.',
    ['qsr_promo', 'editorial_craft']
  ),
  makeBrief(
    54,
    "Domino's",
    'food_beverage',
    'Design an energetic delivery campaign with bold typography and clear promotional hierarchy.',
    'Animate the pizza-making and delivery journey through rhythmic scene transitions.',
    ['qsr_promo', 'editorial_craft']
  ),
  makeBrief(
    55,
    'Starbucks',
    'food_beverage',
    'Create a seasonal coffee editorial using elegant typography and restrained product layouts.',
    'Animate coffee pouring, foam, steam and cup details using macro cinematography.',
    ['editorial_craft', 'qsr_promo', 'luxury']
  ),
  makeBrief(
    56,
    'Pepsi',
    'food_beverage',
    'Build an energetic pop-culture campaign using oversized typography and strong colour contrast.',
    'Create a high-energy sequence of liquid movement, product rotations and rhythmic graphic transitions.',
    ['qsr_promo', 'cultural_event', 'editorial_craft']
  ),
  makeBrief(
    57,
    'Nestle',
    'food_beverage',
    'Design a family-oriented food campaign with approachable typography and structured product layouts.',
    'Create a sequence of food moments connected by natural match cuts.',
    ['qsr_promo', 'editorial_craft']
  ),
  makeBrief(
    58,
    'Oreo',
    'food_beverage',
    'Create playful, circular typographic compositions around the cookie silhouette.',
    'Animate the twist, separation and dunk as a stylised visual narrative.',
    ['qsr_promo', 'editorial_craft']
  ),
  makeBrief(
    59,
    'KitKat',
    'food_beverage',
    'Create a highly recognisable red campaign poster with expressive lettering and strong negative space.',
    'Turn the breaking of a chocolate bar into a rhythmic transition sequence.',
    ['qsr_promo', 'editorial_craft']
  ),
  makeBrief(
    60,
    'Heinz',
    'food_beverage',
    'Design an iconic packaging-led poster using bold red typography and minimal composition.',
    'Create a product-focused sequence involving bottle rotation, sauce movement and graphic reveals.',
    ['qsr_promo', 'editorial_craft']
  ),

  // G. Aviation, Travel & Hospitality (61-70)
  makeBrief(
    61,
    'Emirates',
    'aviation_travel',
    'Create a premium aviation campaign with elegant typography and sophisticated photographic layouts.',
    'Reveal an aircraft through cinematic aerial perspectives, airport architecture and carefully controlled camera movement.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    62,
    'Qatar Airways',
    'aviation_travel',
    'Develop a luxury travel campaign with refined typographic hierarchy and rich photography.',
    'Animate a journey from terminal architecture to aircraft interiors and destination landscapes.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    63,
    'Singapore Airlines',
    'aviation_travel',
    'Create a graceful hospitality campaign with elegant serif and sans-serif combinations.',
    'Use flowing transitions inspired by fabric, clouds and aircraft movement.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    64,
    'Airbnb',
    'aviation_travel',
    'Design an editorial campaign around the feeling of belonging, using warm typography and human-centred layouts.',
    'Transition through distinct homes, cities and personal travel experiences.',
    ['editorial_craft']
  ),
  makeBrief(
    65,
    'Booking.com',
    'aviation_travel',
    'Develop a clear travel advertisement with strong typographic hierarchy and destination-led compositions.',
    'Animate a booking journey from destination discovery to accommodation presentation.',
    ['saas_fintech', 'qsr_promo', 'editorial_craft']
  ),
  makeBrief(
    66,
    'Marriott',
    'aviation_travel',
    'Create a luxury hospitality campaign with sophisticated editorial typography.',
    'Reveal a hotel environment through architectural camera movement and detailed interior photography.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    67,
    'Hilton',
    'aviation_travel',
    'Design an elegant hospitality campaign using strong serif typography and balanced layouts.',
    'Create a continuous arrival-to-room cinematic sequence.',
    ['luxury', 'editorial_craft']
  ),
  makeBrief(
    68,
    'Uber',
    'aviation_travel',
    'Build an urban mobility campaign with bold functional typography and clean graphic layouts.',
    'Animate a city journey using moving maps, vehicle tracking and location-inspired transitions.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    69,
    'Grab',
    'aviation_travel',
    'Create an accessible everyday-services campaign with colourful modular typography.',
    'Connect mobility, food delivery and digital service scenarios through consistent interface-inspired animations.',
    ['saas_fintech', 'qsr_promo', 'editorial_craft']
  ),
  makeBrief(
    70,
    'Ethiopian Airlines',
    'aviation_travel',
    'Create a sophisticated African aviation editorial with confident typography and destination-led photography.',
    'Connect African landscapes, aircraft movement and international destinations in a cinematic travel story.',
    ['luxury', 'editorial_craft', 'cultural_event']
  ),

  // H. Sports, Outdoor & Performance (71-80)
  makeBrief(
    71,
    'Adidas',
    'sports_outdoor',
    'Design an athletic campaign using bold typography, strong geometry and experimental layouts.',
    'Use athlete movement, graphic stripes and rhythmic cuts to create a unified visual sequence.',
    ['editorial_craft', 'cultural_event']
  ),
  makeBrief(
    72,
    'Puma',
    'sports_outdoor',
    'Create a youthful performance campaign with dynamic display typography.',
    'Animate sprinting, jumping and product details with precise speed ramps.',
    ['editorial_craft', 'cultural_event', 'qsr_promo']
  ),
  makeBrief(
    73,
    'New Balance',
    'sports_outdoor',
    'Develop an understated performance editorial with refined type and strong photographic grids.',
    'Use documentary-inspired running sequences and detailed shoe close-ups.',
    ['editorial_craft']
  ),
  makeBrief(
    74,
    'Converse',
    'sports_outdoor',
    'Design a street-culture poster with expressive lettering and experimental placement.',
    'Build a youth-culture film around movement, footwear, music and urban environments.',
    ['cultural_event', 'editorial_craft']
  ),
  makeBrief(
    75,
    'Under Armour',
    'sports_outdoor',
    'Create a disciplined training campaign with condensed typography and dramatic contrast.',
    'Show athletic effort through powerful close-ups, sweat, movement and controlled camera tracking.',
    ['editorial_craft']
  ),
  makeBrief(
    76,
    'ASICS',
    'sports_outdoor',
    'Design a science-inspired running campaign with precise typographic systems.',
    'Visualise running mechanics, foot movement and the interaction between athlete and ground.',
    ['editorial_craft', 'saas_fintech']
  ),
  makeBrief(
    77,
    'Patagonia',
    'sports_outdoor',
    'Create an environmental editorial with documentary photography and restrained typography.',
    'Use landscape cinematography, natural sound cues and slow environmental transitions.',
    ['editorial_craft']
  ),
  makeBrief(
    78,
    'The North Face',
    'sports_outdoor',
    'Develop an expedition-inspired poster with bold, rugged typography.',
    'Create a cinematic mountain ascent with environmental depth and carefully staged camera movement.',
    ['editorial_craft']
  ),
  makeBrief(
    79,
    'Oakley',
    'sports_outdoor',
    'Build a futuristic sports eyewear campaign with angular typography and technical graphic elements.',
    'Showcase lenses, reflections and fast-moving athletes using macro product cinematography.',
    ['editorial_craft', 'saas_fintech']
  ),
  makeBrief(
    80,
    'GoPro',
    'sports_outdoor',
    'Create a high-energy adventure campaign using bold typography and photographic collage.',
    'Simulate a continuous first-person journey through action footage, with controlled transitions and perspective changes.',
    ['cultural_event', 'editorial_craft']
  ),

  // I. Entertainment, Gaming & Media (81-90)
  makeBrief(
    81,
    'Disney',
    'entertainment_gaming',
    'Create a magical entertainment poster with expressive title typography and cinematic hierarchy.',
    'Build a storybook-style logo and title reveal with atmospheric lighting and dimensional transitions.',
    ['cultural_event', 'editorial_craft', 'luxury']
  ),
  makeBrief(
    82,
    'Pixar',
    'entertainment_gaming',
    'Design a character-led film poster with carefully balanced typography and emotional composition.',
    'Create a short animated character introduction with expressive movement, believable physics and a memorable ending.',
    ['cultural_event', 'editorial_craft']
  ),
  makeBrief(
    83,
    'Warner Bros.',
    'entertainment_gaming',
    'Develop a cinematic title treatment with strong hierarchy and dramatic composition.',
    'Transform a shield-inspired graphic into an atmospheric film-opening sequence.',
    ['cultural_event', 'editorial_craft']
  ),
  makeBrief(
    84,
    'Universal Pictures',
    'entertainment_gaming',
    'Create an epic film campaign with oversized title lettering and dramatic environmental depth.',
    'Build a planetary-scale cinematic reveal with controlled camera travel.',
    ['cultural_event', 'editorial_craft']
  ),
  makeBrief(
    85,
    'HBO',
    'entertainment_gaming',
    'Create a sophisticated series-poster system using expressive typography and restrained composition.',
    'Design an atmospheric television opening with layered imagery, deliberate pacing and a distinctive title reveal.',
    ['editorial_craft', 'luxury']
  ),
  makeBrief(
    86,
    'BBC',
    'entertainment_gaming',
    'Build a clear editorial identity for a documentary or news programme.',
    'Create a modular broadcast opener with structured typography, graphic transitions and precise timing.',
    ['editorial_craft', 'saas_fintech']
  ),
  makeBrief(
    87,
    'CNN',
    'entertainment_gaming',
    'Design a broadcast information system with strong headline hierarchy and readable data layouts.',
    'Create a professional breaking-news-style opener using moving data panels and restrained transitions, without fabricated live news.',
    ['editorial_craft', 'saas_fintech']
  ),
  makeBrief(
    88,
    'Twitch',
    'entertainment_gaming',
    'Create a gaming and creator campaign with energetic typographic treatments and expressive layouts.',
    'Animate chat-like visual elements, streaming frames and gaming culture into a coordinated intro.',
    ['cultural_event', 'saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    89,
    'Roblox',
    'entertainment_gaming',
    'Design a playful gaming campaign using modular geometric typography.',
    'Build a world-hopping animation in which environments transform into one another with consistent perspective.',
    ['cultural_event', 'editorial_craft']
  ),
  makeBrief(
    90,
    'Epic Games',
    'entertainment_gaming',
    'Develop a cinematic gaming technology poster with dramatic display lettering.',
    'Create a virtual-world transition with environmental construction, camera fly-throughs and dimensional visual effects.',
    ['cultural_event', 'saas_fintech', 'editorial_craft']
  ),

  // J. African Brands, Commerce & Telecommunications (91-100)
  makeBrief(
    91,
    'MTN',
    'african_brands_telecom',
    'Create a bold telecommunications campaign using vibrant yellow, black and expressive headline typography.',
    'Animate communication signals connecting people, cities and communities across a visually diverse African landscape.',
    ['cultural_event', 'qsr_promo', 'saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    92,
    'Airtel',
    'african_brands_telecom',
    'Design a contemporary connectivity campaign with distinctive red typography and clean layouts.',
    'Transform a single communication signal into interconnected people, devices and locations.',
    ['saas_fintech', 'cultural_event', 'editorial_craft']
  ),
  makeBrief(
    93,
    'Flutterwave',
    'african_brands_telecom',
    'Create a sophisticated African fintech campaign with vibrant gradients, confident typography and abstract financial graphics.',
    'Visualise cross-border payments through interconnected geometric pathways and animated transaction journeys.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    94,
    'Paystack',
    'african_brands_telecom',
    'Develop a clean developer-focused payment campaign with precise typography and minimal layouts.',
    'Animate an online checkout experience, from payment initiation to confirmation, using crisp UI transitions.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    95,
    'Jumia',
    'african_brands_telecom',
    'Create an energetic e-commerce campaign with strong promotional hierarchy, product grids and bold typography.',
    'Animate products entering a shopping interface, moving through a fulfilment journey and arriving at the customer.',
    ['qsr_promo', 'saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    96,
    'Interswitch',
    'african_brands_telecom',
    'Design an enterprise financial technology campaign with structured typography and strong information architecture.',
    'Visualise a connected payment infrastructure through network diagrams, transaction flows and layered technical animations.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    97,
    'Moniepoint',
    'african_brands_telecom',
    'Develop a business-focused fintech campaign with clear typography, modern layouts and confident colour usage.',
    'Tell the story of a merchant accepting payments and managing business transactions through an animated interface.',
    ['saas_fintech', 'editorial_craft']
  ),
  makeBrief(
    98,
    'M-PESA',
    'african_brands_telecom',
    'Create an accessible mobile-money campaign with bold typography and human-centred storytelling.',
    'Animate money moving between people, businesses and communities using simple, understandable visual sequences.',
    ['saas_fintech', 'cultural_event', 'editorial_craft']
  ),
  makeBrief(
    99,
    'Dangote',
    'african_brands_telecom',
    'Develop a monumental industrial identity campaign with powerful typography and architectural composition.',
    'Visualise manufacturing, logistics, industrial infrastructure and large-scale production through cinematic camera movements.',
    ['editorial_craft', 'luxury', 'saas_fintech']
  ),
  makeBrief(
    100,
    'DStv',
    'african_brands_telecom',
    'Create an entertainment campaign with expressive typography, programme-inspired visual layouts and strong colour hierarchy.',
    'Transition between fictional entertainment genres using cinematic wipes, title animations and a unified brand signature.',
    ['cultural_event', 'editorial_craft', 'qsr_promo']
  ),
];
