import type { FeaturePageData } from './featuresData';

/**
 * 20 High-Intent Free Mini-Tool SEO Pages
 * Automatically mounted at /tools/:slug, indexed into ToolsDirectoryPage,
 * prerendered to static HTML shells via seo/prerenderPlugin.ts, and added to sitemap.xml.
 */
export const MINI_TOOL_SEO_PAGES: Record<string, FeaturePageData> = {
  '450gsm-hoodie-mockup': {
    slug: '450gsm-hoodie-mockup',
    category: 'tool',
    title: '450GSM Heavyweight Hoodie Mockup Generator',
    metaTitle: 'Free 450GSM Heavyweight Hoodie Mockup Generator — Acid Wash & Puff Ink | Kreathief',
    metaDescription:
      'Create realistic 450GSM heavyweight boxy hoodie mockups online free. Upload chest and sleeve artwork with acid wash cotton grain, puff ink, and embroidery physics.',
    badge: 'Streetwear Blank Physics',
    headline: 'Render 450GSM heavyweight hoodie mockups without Photoshop.',
    subheadline:
      'Drop your streetwear logo onto boxy Rue Porter and Comfort Colors style heavyweight blanks with acid wash grain, puff print embossing, and dual-zone chest + sleeve prints.',
    heroCta: 'Open 450GSM Hoodie Mockup',
    editorToolParam: 'mockup',
    demoType: 'mockup',
    benefits: [
      {
        title: 'Authentic 450GSM Cotton & Acid Wash Physics',
        description:
          'Layer real heavyweight fleece weave, vintage acid wash, and sun-faded mineral dye overlays so flat-lays never look like flat clipart.',
        iconName: 'Cube',
      },
      {
        title: 'Multi-Zone Chest, Back & Sleeve Prints',
        description:
          'Print independent zones on the same hoodie simultaneously, pairing a left-chest embroidered mark with a puff-ink center back graphic.',
        iconName: 'Layers',
      },
      {
        title: '300 DPI Preflight Before Print',
        description:
          'Automatic DPI warnings flag low-resolution artwork before you send DTF, screen print, or embroidery files to your manufacturer.',
        iconName: 'Shield',
      },
      {
        title: 'Instant Shopify & Lookbook Exports',
        description:
          'Download transparent 4K PNGs, 1:1 Shopify store mains, 4:5 Instagram feed shots, and 9:16 Reels cards with zero watermarks.',
        iconName: 'Download',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Choose your 450GSM blank colorway',
        description:
          'Pick washed obsidian, bone cream, heather ash, forest moss, or sync directly from your Brand Kit hex.',
      },
      {
        step: '02',
        title: 'Upload chest, sleeve, or neck-tag artwork',
        description: 'Drop transparent PNG or SVG artwork and pick Screen Print, Puff Ink, Embroidery, or Foil finish.',
      },
      {
        step: '03',
        title: 'Export store-ready visuals or ZIP pack',
        description: 'Export crisp 4K mockups or a full multi-colorway Shopify ZIP bundle in one click.',
      },
    ],
    overview: [
      'Independent streetwear founders spend hours hunting down expensive PSD hoodie templates or waiting on sample shoots before running pre-order drops. Kreathief gives you a browser-native 450GSM heavyweight hoodie mockup studio engineered specifically for boxy silhouettes, heavyweight cotton grain, and realistic ink displacement.',
      'Unlike basic sticker-paste mockup websites, Kreathief supports simultaneous multi-zone printing (such as left-chest embroidery plus sleeve patch or center back puff print), real fabric wash overlays, and Brand Kit colorway synchronization so your entire drop stays visually cohesive across Shopify, Instagram, and client proofs.',
    ],
    faqs: [
      {
        question: 'Is the 450GSM heavyweight hoodie mockup generator free with no watermark?',
        answer:
          'Yes. You can upload your logo, customize hoodie colorways and fabric wash textures, and export high-resolution PNG mockups completely free with zero watermarks.',
      },
      {
        question: 'Can I put artwork on both the chest and the sleeve or neck label?',
        answer:
          'Yes. Kreathief Multi-Zone Apparel Prints let you place independent graphics on two zones of the same garment with separate print finishes such as Puff Ink and Embroidery.',
      },
      {
        question: 'Does it warn me if my artwork is too low-resolution for DTF or screen printing?',
        answer:
          'Yes. Built-in print preflight checks your uploaded artwork dimensions against target print width and alerts you if DPI drops below 300 DPI.',
      },
    ],
    relatedSlugs: ['shopify-mockup-pack', 'acid-wash-tshirt-mockup', 'puff-print-mockup-generator'],
  },

  'free-image-eraser': {
    slug: 'free-image-eraser',
    category: 'tool',
    title: 'Free Precision Image Eraser & Alpha Brush',
    metaTitle: 'Free Online Image Eraser — Soft Feather Alpha Brush & Checkerboard | Kreathief',
    metaDescription:
      'Erase parts of any PNG or photo online with a precision soft-feathered alpha brush, live transparency checkerboard preview, and non-destructive restore mode.',
    badge: 'Precision Alpha & Stroke Eraser',
    headline: 'Erase photo pixels cleanly with live checkerboard precision.',
    subheadline:
      'Paint away unwanted edges, halos, or background fragments using hard or soft-feathered alpha brushes with real-time transparency grid visibility and instant restore.',
    heroCta: 'Launch Free Image Eraser',
    editorToolParam: 'magic_eraser',
    demoType: 'eraser',
    benefits: [
      {
        title: 'Live Checkerboard Transparency Preview',
        description:
          'See exact erased alpha boundaries over a calibrated studio checkerboard while brushing so zero stray halo pixels survive.',
        iconName: 'Grid',
      },
      {
        title: 'Hard Cut & Soft-Feathered Brush Modes',
        description:
          'Switch seamlessly between razor-sharp product edges and feathered portrait blending with adjustable brush size and hardness.',
        iconName: 'Wand',
      },
      {
        title: 'Non-Destructive Restore & Undo',
        description:
          'Flip to Restore mode to paint back accidentally erased details at any moment without restarting your edit.',
        iconName: 'Undo',
      },
      {
        title: 'Real-Time Vector Stroke Carve Eraser',
        description:
          'Slice hand-drawn strokes and vector paths directly on the canvas with live split preview before releasing the pointer.',
        iconName: 'Crop',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Upload any PNG, WebP, or JPG',
        description: 'Drop your image onto the Kreathief canvas and select Erase in the floating or top toolbar.',
      },
      {
        step: '02',
        title: 'Brush with live checkerboard feedback',
        description: 'Adjust brush diameter and feathering to clean edges or carve transparent windows accurately.',
      },
      {
        step: '03',
        title: 'Export crisp transparent PNG',
        description:
          'Download a full-resolution transparent PNG or drop the cleaned cutout directly into a flyer or mockup.',
      },
    ],
    overview: [
      'Automatic background removers often leave faint halos around glass, braids, or complex product handles. Kreathief pairs 1-click AI cutouts with a precision manual Image Eraser that renders a live transparency checkerboard directly behind your active image layer while you paint.',
      'For illustrators and graphic designers working with drawn paths, Kreathief also includes a real-time Canvas Stroke Eraser that previews live split segments as you drag across ink lines, giving you desktop-grade precision in any browser tab.',
    ],
    faqs: [
      {
        question: 'Does the Free Image Eraser export transparent PNG files?',
        answer:
          'Yes. Erased regions write directly to the image alpha channel and export cleanly as lossless transparent PNGs with zero watermarks.',
      },
      {
        question: 'What is the difference between Magic Eraser and the Precision Image Eraser?',
        answer:
          'Magic Eraser uses AI inpainting to fill erased objects with reconstructed background textures, while the Precision Image Eraser paints true alpha transparency for clean cutouts and composites.',
      },
    ],
    relatedSlugs: ['magic-eraser', 'background-remover', 'ai-backdrop-swap'],
  },

  'church-flyer-maker': {
    slug: 'church-flyer-maker',
    category: 'tool',
    title: 'Free Church Flyer Maker Online',
    metaTitle: 'Free Church Flyer Maker Online — Sunday Service, Vigil & Revival Posters | Kreathief',
    metaDescription:
      'Design high-impact Sunday Service, Night of Fire Vigil, Youth Conference, and Thanksgiving church flyers online free with portrait rings, gold light rays, and zero watermarks.',
    badge: 'Ministry & Event Templates',
    headline: 'Design Sunday service and revival flyers in minutes.',
    subheadline:
      'Start with pro-grade church templates, drop guest minister portraits into smart gold rims, add realistic African and global human cutouts, and export 4K PNG or CMYK print PDFs.',
    heroCta: 'Design Church Flyer Free',
    editorToolParam: 'templates',
    demoType: 'styles',
    benefits: [
      {
        title: 'Smart Guest Minister Portrait Framing',
        description:
          'Remove portrait backgrounds in 1 click, match lighting temperature automatically, and clip cleanly behind golden rings and editorial typography.',
        iconName: 'Sparkles',
      },
      {
        title: 'Zero-Slop Typography & Arch Warps',
        description:
          'Pair bold condensed display headlines with clean script accents, curved badge arches, and readable service time schedules.',
        iconName: 'Layers',
      },
      {
        title: 'Print-Shop Ready 300 DPI CMYK PDF',
        description:
          'Export A4/A5 flyers and roll-up banners with 3mm bleed and crop marks so local print shops print crisp colors on the first run.',
        iconName: 'Download',
      },
      {
        title: '1-Tap WhatsApp Approval Links',
        description:
          'Share a zero-login client proof link on WhatsApp so pastors and media leads can pin text corrections before Sunday announcements.',
        iconName: 'Share',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Pick a Sunday, Vigil, or Convention layout',
        description: 'Open curated worship, revival, youth conference, or thanksgiving flyer templates in the studio.',
      },
      {
        step: '02',
        title: 'Drop minister portraits and service info',
        description:
          'Auto-remove backgrounds, apply color-temperature matching, and update theme, date, venue, and stream links.',
      },
      {
        step: '03',
        title: 'Export for WhatsApp, Instagram, and Print',
        description:
          'Download 4K square posts, 9:16 WhatsApp Status cards, or 300 DPI CMYK print PDFs with zero watermarks.',
      },
    ],
    overview: [
      'Church media teams turn around multiple flyers every single week for Sunday services, midweek vigils, choir concerts, and annual conventions. Kreathief eliminates the clunky mobile workflow and expensive desktop subscriptions by putting pro lighting, clean portrait cutouts, curved typography, and 300 DPI print exports into one fast browser studio.',
    ],
    faqs: [
      {
        question: 'Can I make church flyers free without Kreathief watermarks?',
        answer:
          'Yes. Every template export—including 4K PNG, Instagram Story, and 300 DPI CMYK print PDF—is 100% watermark-free on the Starter plan.',
      },
      {
        question: 'Can pastors or church leaders review the flyer before printing?',
        answer:
          'Yes. Click Share in the editor to generate a zero-login review link you can send over WhatsApp for pinned feedback and 1-tap approval.',
      },
    ],
    relatedSlugs: ['afrobeats-poster-maker', 'church-club-flyer-maker', 'cmyk-print-pdf'],
  },

  'afrobeats-poster-maker': {
    slug: 'afrobeats-poster-maker',
    category: 'tool',
    title: 'Afrobeats Concert & Detty December Poster Maker',
    metaTitle: 'Free Afrobeats Concert, DJ & Event Poster Maker Online | Kreathief',
    metaDescription:
      'Create Lagos concert, Detty December rave, DJ lineup, and Afrobeats tour posters online free. Studio portrait cutouts, chrome typography, and 9:16 Reels export.',
    badge: 'Music, Tour & Nightlife',
    headline: 'Build high-energy Afrobeats concert and DJ posters.',
    subheadline:
      'Design headline tour announcements, Detty December club flyers, and festival lineups with crisp artist cutouts, contact shadows, custom display fonts, and instant story resizing.',
    heroCta: 'Create Concert Poster Free',
    editorToolParam: 'templates',
    demoType: 'styles',
    benefits: [
      {
        title: 'Editorial Artist Cutouts & Contact Shadows',
        description:
          'Isolate headliners cleanly with hair-safe matting, cast grounded floor shadows, and harmonize skin lighting to neon or golden-hour stages.',
        iconName: 'Sparkles',
      },
      {
        title: 'Upload Custom Tour & Record Label Fonts',
        description:
          'Drag in .ttf, .otf, or .woff2 display fonts and adjust variable weights smoothly for unmistakable artist branding.',
        iconName: 'Layers',
      },
      {
        title: 'Multi-Format Event Pack in 1 Click',
        description:
          'Resize one master poster into 1:1 Instagram posts, 4:5 ticket drops, 9:16 TikTok/Reels covers, and 300 DPI street print bills.',
        iconName: 'Maximize',
      },
      {
        title: 'Brand Kit & Sponsor Logo Strips',
        description:
          'Keep promoter marks, ticketing QR codes, and sponsor lockups razor-sharp with clean SVG vectors and spacing guides.',
        iconName: 'Grid',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Start from an Afrobeats or club poster grid',
        description:
          'Pick a bold concert, festival, or VIP nightlife artboard built for high scroll-stopping contrast.',
      },
      {
        step: '02',
        title: 'Drop artist photos and lineup typography',
        description:
          'Cut out performers in 1 click, clip textures inside headline letters, and embed your ticket link QR code.',
      },
      {
        step: '03',
        title: 'Export social sizes and print posters',
        description: 'Download 4K PNGs, animated Reels clips, or print-shop CMYK PDFs with bleed and crop marks.',
      },
    ],
    overview: [
      'From Lagos and Accra to London and Toronto, Afrobeats promoters, DJs, and artist managers need visuals that look like major-label art direction—not generic templates. Kreathief combines hair-accurate portrait isolation, custom font uploads, photo-inside-text masking, and vector QR ticket blocks so event posters ship fast and sell out rooms.',
    ],
    faqs: [
      {
        question: 'Can I upload my own record label or artist custom fonts?',
        answer:
          'Yes. Kreathief supports instant .ttf, .otf, .woff, and .woff2 font uploads with persistent browser storage and variable font weight sliders.',
      },
      {
        question: 'Can I add a scannable ticket QR code to my event poster?',
        answer:
          'Yes. Generate sharp vector QR codes directly inside Kreathief so attendees can scan straight to your Eventbrite, Tix.africa, or Dice ticket page.',
      },
    ],
    relatedSlugs: ['church-flyer-maker', 'text-photo-mask-maker', 'custom-font-poster-maker'],
  },

  'shopify-mockup-pack': {
    slug: 'shopify-mockup-pack',
    category: 'tool',
    title: '1-Click Shopify Multi-Variant Mockup ZIP Pack',
    metaTitle: 'Free Shopify Multi-Variant Mockup ZIP Pack Generator | Kreathief',
    metaDescription:
      'Generate a complete Shopify product mockup ZIP in 1 click: 1:1 store main, 4:5 Instagram feed, 9:16 Story, transparent PNG, and 4 colorways cleanly named for instant upload.',
    badge: 'eCommerce Store Accelerator',
    headline: 'Export a complete Shopify mockup ZIP pack in one click.',
    subheadline:
      'Stop exporting garment colorways and aspect ratios one by one. Upload artwork once and download 1:1 Main, 4:5 IG Feed, 9:16 Story, transparent PNG, and 4 colorways cleanly named in a single ZIP.',
    heroCta: 'Generate Shopify Mockup Pack',
    editorToolParam: 'mockup',
    demoType: 'mockup',
    benefits: [
      {
        title: 'Cleanly Named SKU & Colorway Filenames',
        description:
          'Every file inside the ZIP follows consistent SKU naming (main-1x1, feed-4x5, story-9x16, transparent, and colorways) for effortless Shopify bulk uploads.',
        iconName: 'Download',
      },
      {
        title: 'Batch Multi-SKU Exporter',
        description:
          'Upload up to 10 graphic designs at once and export separate store-ready ZIP packs automatically with locked print placement.',
        iconName: 'Zap',
      },
      {
        title: 'Brand Kit Colorway Sync',
        description:
          'Generate matching garment variants across all your saved Brand Kit hex codes while preserving natural cotton folds and shadows.',
        iconName: 'Layers',
      },
      {
        title: 'Interactive Client & Supplier Proof Links',
        description:
          'Share a no-login proof URL so co-founders or factories can inspect front, back, and sleeve prints before bulk production.',
        iconName: 'Share',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Select your apparel or packaging blank',
        description: 'Pick from 450GSM hoodies, heavyweight tees, caps, totes, or UV-wrapped 3D boxes and bottles.',
      },
      {
        step: '02',
        title: 'Lock artwork placement and colorways',
        description: 'Position your print zone once and choose the 4 store colorways you want bundled in the pack.',
      },
      {
        step: '03',
        title: 'Download the Shopify ZIP Pack',
        description: 'Unzip and drag directly into Shopify Product Media, Meta Ads Manager, and Instagram Stories.',
      },
    ],
    overview: [
      'Launching a 10-piece Shopify collection typically means manually re-exporting 40 to 80 mockups across different aspect ratios and garment colors. Kreathief automates the entire product photography pipeline into a single click—bundling 1:1 Shopify storefront images, 4:5 Instagram carousels, 9:16 Story promos, transparent PNG cutouts, and 4 colorways into one organized ZIP archive.',
    ],
    faqs: [
      {
        question: 'What exact files are inside the Shopify Mockup ZIP Pack?',
        answer:
          'Each ZIP pack includes a 1:1 Shopify Main square, 4:5 Instagram Feed portrait, 9:16 Story/Reel visual, transparent PNG cutout, and 4 matched colorway renders named cleanly for instant store import.',
      },
      {
        question: 'Can I batch-export multiple graphics for an entire collection?',
        answer:
          'Yes. Use Kreathief Batch Multi-SKU Mode inside Mockup Studio to drop multiple designs and export individual ZIP packs using the same locked garment angle and lighting.',
      },
    ],
    relatedSlugs: ['450gsm-hoodie-mockup', 'brand-kit-mockup-generator', '3d-packaging-mockup-generator'],
  },

  'acid-wash-tshirt-mockup': {
    slug: 'acid-wash-tshirt-mockup',
    category: 'tool',
    title: 'Acid Wash & Vintage Streetwear Tee Mockup',
    metaTitle: 'Free Acid Wash & Oversized Boxy T-Shirt Mockup Generator | Kreathief',
    metaDescription:
      'Create vintage acid wash, sun-faded, and 300GSM oversized boxy t-shirt mockups online free with realistic cotton grain and displacement mapping.',
    badge: 'Vintage Wash Physics',
    headline: 'Authentic acid wash and boxy tee mockups in seconds.',
    subheadline:
      'Wrap streetwear graphics onto heavyweight dropped-shoulder tees with mineral acid wash overlays, vintage heather cotton texture, and natural crease bending.',
    heroCta: 'Design Acid Wash Tee Mockup',
    editorToolParam: 'mockup',
    demoType: 'mockup',
    benefits: [
      {
        title: '1-Click Acid Wash & Mineral Dye Grain',
        description:
          'Toggle Acid Wash, Heavy Cotton Grain, or Heather Fleece overlays so blank tees carry real tactile depth.',
        iconName: 'Sparkles',
      },
      {
        title: 'True Luma Crease Displacement',
        description:
          'Your graphic follows every rib-collar curve and torso fold automatically so prints look authentically screen-printed.',
        iconName: 'Cube',
      },
      {
        title: 'Lookbook & Studio Scene Swaps',
        description:
          'Present your flat-lay on concrete, stone, studio cyclorama, or urban lookbook scenes without hiring a studio.',
        iconName: 'Grid',
      },
      {
        title: 'Reusable Garment Presets',
        description:
          'Save your exact camera angle, wash strength, and chest coordinates as a reusable preset for every future drop.',
        iconName: 'Layers',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Pick an oversized boxy tee blank',
        description:
          'Choose front, back, or folded streetwear blanks in washed charcoal, chalk white, or custom Brand Kit hues.',
      },
      {
        step: '02',
        title: 'Apply Acid Wash texture and artwork',
        description: 'Drop your PNG or SVG design, select Acid Wash surface physics, and dial in vintage ink blend.',
      },
      {
        step: '03',
        title: 'Export high-res PNG or Shopify ZIP',
        description: 'Download watermark-free 4K mockups ready for product pages, lookbooks, and pre-order teasers.',
      },
    ],
    overview: [
      'Vintage washed tees and oversized 280–320GSM blanks define modern streetwear, yet standard mockup websites only offer thin, glossy blanks. Kreathief renders true mineral acid wash grain, distressed screen-print blending, and heavyweight boxy proportions directly in your browser.',
    ],
    faqs: [
      {
        question: 'Can I customize the exact vintage garment color?',
        answer:
          'Yes. Pick any custom hex color or pull directly from your saved Brand Kit while keeping realistic shadows and acid-wash texture intact.',
      },
      {
        question: 'Does Kreathief support both front and back t-shirt prints?',
        answer:
          'Yes. Create front-chest, oversized center-back, sleeve, and inside neck-tag prints with saved presets.',
      },
    ],
    relatedSlugs: ['450gsm-hoodie-mockup', 'puff-print-mockup-generator', 'shopify-mockup-pack'],
  },

  'puff-print-mockup-generator': {
    slug: 'puff-print-mockup-generator',
    category: 'tool',
    title: '3D Puff Print & Embroidery Mockup Generator',
    metaTitle: 'Free 3D Puff Print & Embroidery Apparel Mockup Generator | Kreathief',
    metaDescription:
      'Preview raised 3D puff ink, dense satin embroidery, metallic foil, and distressed screen print finishes on hoodies, tees, and caps online free.',
    badge: 'Tactile Ink & Stitch Finishes',
    headline: 'Preview raised 3D puff ink and embroidery before sampling.',
    subheadline:
      'Turn flat vector logos into tactile raised puff prints, stitched chest embroidery, or metallic foil directly on heavyweight apparel blanks.',
    heroCta: 'Try Puff Print Mockups Free',
    editorToolParam: 'mockup',
    demoType: 'mockup',
    benefits: [
      {
        title: 'Raised Puff Ink Specular Shading',
        description:
          'Simulates dimensional ink lift, soft edge bevels, and matte light catch so clients see real print depth.',
        iconName: 'Cube',
      },
      {
        title: 'Stitched Embroidery & Metallic Foil Modes',
        description:
          'Switch any artwork zone between Standard Screen Print, Puff Ink, Embroidery, and Foil without re-uploading.',
        iconName: 'Sparkles',
      },
      {
        title: 'Mix Finishes Across Multi-Zone Prints',
        description:
          'Pair a stitched chest crest with a raised puff-ink sleeve or back graphic on the exact same mockup.',
        iconName: 'Layers',
      },
      {
        title: 'Factory-Ready DPI Checks',
        description:
          'Confirm artwork resolution meets 300 DPI production standards before exporting tech-pack mockups.',
        iconName: 'Shield',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Upload a transparent logo or graphic',
        description: 'Drop crisp PNG or SVG artwork onto a hoodie, crewneck, tee, or structured cap blank.',
      },
      {
        step: '02',
        title: 'Select Puff Ink or Embroidery finish',
        description:
          'Toggle your preferred tactile finish per print zone and fine-tune fabric lighting and crease depth.',
      },
      {
        step: '03',
        title: 'Export 4K mockup or share proof link',
        description: 'Download store-ready renders or send an interactive approval link straight to your team.',
      },
    ],
    overview: [
      'Sampling puff-ink and embroidered garments is expensive and slow. Kreathief lets apparel brands validate placement, scale, and raised print finishes digitally so you can run high-converting pre-orders and align manufacturers before paying for screens or digitizing.',
    ],
    faqs: [
      {
        question: 'Can I combine puff ink and embroidery on one garment?',
        answer:
          'Yes. Multi-Zone Apparel Prints let you assign different finishes to Zone 1 and Zone 2 independently on the same garment.',
      },
      {
        question: 'What artwork format produces the sharpest puff print preview?',
        answer:
          'Transparent SVG or high-resolution PNG (at least 1500px wide) produces crisp raised edges and clean stitch borders.',
      },
    ],
    relatedSlugs: ['450gsm-hoodie-mockup', 'acid-wash-tshirt-mockup', 'print-dpi-preflight-checker'],
  },

  'youtube-thumbnail-maker': {
    slug: 'youtube-thumbnail-maker',
    category: 'tool',
    title: 'High-CTR YouTube Thumbnail Maker & Cutouts',
    metaTitle: 'Free YouTube Thumbnail Maker — Crisp Subject Cutouts & Bold Type | Kreathief',
    metaDescription:
      'Build scroll-stopping 1280x720 YouTube thumbnails with hair-safe portrait cutouts, anti-slop human poses, dramatic color grading, and zero watermarks.',
    badge: 'Creator CTR Studio',
    headline: 'Design high-CTR YouTube thumbnails that pop on mobile.',
    subheadline:
      'Cut out creator reactions with sub-pixel hair accuracy, match studio lighting, layer bold 3-word hooks, and test legibility at small mobile sizes.',
    heroCta: 'Create YouTube Thumbnail Free',
    editorToolParam: 'assistant',
    demoType: 'bg_remove',
    benefits: [
      {
        title: 'Hair-Accurate Reaction Cutouts',
        description:
          'Isolate portraits cleanly without jagged edges or gray halos, then add crisp rim light and directional contact shadows.',
        iconName: 'Sparkles',
      },
      {
        title: '3,000+ Anti-Slop Human & 3D Props',
        description:
          'Drop real studio props, devices, cash stacks, and expressive multi-ethnic human cutouts straight from the Elements library.',
        iconName: 'Layers',
      },
      {
        title: 'Editable AI Thumbnail Layouts',
        description:
          'Generate 3 creative directions from your video title and tweak every text layer, outline, and arrow individually.',
        iconName: 'Wand',
      },
      {
        title: 'Exact 1280x720 & 4K Export',
        description:
          'Export sharp under-2MB JPG or PNG files sized specifically for YouTube Studio uploads with zero watermarks.',
        iconName: 'Download',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Start with a 16:9 thumbnail canvas',
        description: 'Launch a 1280x720 thumbnail artboard or generate 3 AI layout concepts from your video hook.',
      },
      {
        step: '02',
        title: 'Cut out your subject and add visual contrast',
        description:
          'Remove photo backgrounds in 1 click, auto-match color temperature, and punch up headline contrast.',
      },
      {
        step: '03',
        title: 'Export crisp YouTube-ready PNG or JPG',
        description: 'Download immediately and upload straight to YouTube Studio without compression artifacts.',
      },
    ],
    overview: [
      'Click-through rate decides whether a YouTube video gets 500 views or 500,000. Kreathief gives creators and thumbnail designers fast portrait isolation, tactile 3D props, photo-inside-text masking, and crisp 16:9 exports in one browser workspace.',
    ],
    faqs: [
      {
        question: 'What resolution does the YouTube Thumbnail Maker export?',
        answer:
          'Thumbnails export at exact YouTube-recommended 1280x720 (16:9) or 2x 2560x1440 resolution in clean PNG or JPG formats.',
      },
      {
        question: 'Can I keep my channel colors and fonts locked across every thumbnail?',
        answer:
          'Yes. Save your channel Brand Kit and enable Brand DNA Lock so every AI concept and manual thumbnail follows your exact typography and colors.',
      },
    ],
    relatedSlugs: ['transparent-png-human-cutouts', 'background-remover', 'text-photo-mask-maker'],
  },

  'linkedin-carousel-maker': {
    slug: 'linkedin-carousel-maker',
    category: 'tool',
    title: '1-Prompt LinkedIn & Instagram Carousel Maker',
    metaTitle: 'Free AI LinkedIn & Instagram Carousel Maker — PDF & PNG Slides | Kreathief',
    metaDescription:
      'Turn one topic or brief into a 5 to 10 slide LinkedIn PDF or Instagram carousel with locked 72px margins, Brand Kit typography, and automatic slide numbering.',
    badge: 'Multi-Slide Deck Director',
    headline: 'Turn one prompt into a 10-slide LinkedIn carousel.',
    subheadline:
      'Generate cohesive 5 to 10 slide carousels with locked grid margins, Brand Kit DNA enforcement, automatic 01/N slide numbering, and 1-click multi-page PDF or PNG export.',
    heroCta: 'Generate Carousel Free',
    editorToolParam: 'assistant',
    demoType: 'styles',
    benefits: [
      {
        title: 'Consistent 72px Safe Grid Across All Slides',
        description:
          'Every slide aligns cleanly from Cover Hook to Final CTA so swiping feels like a curated editorial deck.',
        iconName: 'Grid',
      },
      {
        title: 'Strict Brand Kit DNA Lock',
        description:
          'Enforce your founder or agency hex palette, heading/body fonts, and logo across every generated slide automatically.',
        iconName: 'Shield',
      },
      {
        title: '100% Editable Multi-Artboard Canvas',
        description:
          'Rewrite a statistic, swap a chart, or drop in a product screenshot on any slide without regenerating the rest.',
        iconName: 'Layers',
      },
      {
        title: 'Export LinkedIn PDF or Instagram 4:5 PNGs',
        description:
          'Download a crisp multi-page LinkedIn document PDF or individual 1080x1350 Instagram slides in one click.',
        iconName: 'Download',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Enter your topic and slide count (5–10)',
        description: 'Open AI Creative Director, pick Carousel Mode, and enter your core thesis or outline.',
      },
      {
        step: '02',
        title: 'Apply Brand Kit DNA and refine slides',
        description:
          'All slides generate onto linked artboards with automatic 01/N numbering—edit any text or visual directly.',
      },
      {
        step: '03',
        title: 'Export LinkedIn PDF or Instagram slide pack',
        description: 'Publish straight to LinkedIn Documents or Instagram Carousels with zero watermarks.',
      },
    ],
    overview: [
      'Document carousels remain one of the highest-reach organic formats on LinkedIn and Instagram, yet building 8 aligned slides manually eats hours every week. Kreathief Carousel Director turns a single prompt into a locked-margin, brand-consistent multi-artboard deck that stays 100% editable.',
    ],
    faqs: [
      {
        question: 'Can I export my carousel directly as a LinkedIn PDF document?',
        answer:
          'Yes. Multi-artboard projects export directly as a single multi-page PDF sized for crisp LinkedIn document uploads, or as individual PNGs for Instagram.',
      },
      {
        question: 'Can I edit individual slides after generating the carousel?',
        answer:
          'Yes. Every headline, bullet, accent rule, and slide number is a native editable layer on its own artboard.',
      },
    ],
    relatedSlugs: ['fintech-ad-banner-maker', 'ai-brand-poster-maker', 'smart-resize'],
  },

  'curved-text-generator': {
    slug: 'curved-text-generator',
    category: 'tool',
    title: 'Curved Text, Arch Warp & Circular Badge Maker',
    metaTitle: 'Free Curved Text & Circular Seal Badge Generator Online | Kreathief',
    metaDescription:
      'Bend text along circles, arches, waves, and custom vector paths online free. Built for streetwear chest crests, coffee stamps, and event seals with SVG export.',
    badge: 'Precision Path Typography',
    headline: 'Curve text along arches, circles, and badges effortlessly.',
    subheadline:
      'Create authentic circular seals, arched varsity streetwear logos, and wavy editorial headlines with live radius sliders and crisp editable SVG export.',
    heroCta: 'Create Curved Text Free',
    editorToolParam: 'text',
    demoType: 'vector',
    benefits: [
      {
        title: 'Live Arch, Circle & Wave Warp Controls',
        description:
          'Dial bend angle, radius, tracking, and baseline offset in real time without rasterizing your letters.',
        iconName: 'Wand',
      },
      {
        title: 'Streetwear Crest & Circular Seal Ready',
        description:
          'Combine top and bottom curved arcs around center emblems for authentic apparel badges, stamps, and packaging labels.',
        iconName: 'Sparkles',
      },
      {
        title: 'Custom Font & Variable Weight Support',
        description:
          'Curve any built-in Google font or uploaded .ttf/.otf/.woff2 client typeface with smooth 100–900 weight tuning.',
        iconName: 'Layers',
      },
      {
        title: 'Clean Vector SVG & 4K PNG Export',
        description:
          'Export crisp transparent PNGs or pure vector SVGs ready for embroidery digitizing, vinyl cutting, and print.',
        iconName: 'Download',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Add a text layer and choose a font',
        description:
          'Type your brand name, city, or slogan and select a bold sans, serif, or custom uploaded typeface.',
      },
      {
        step: '02',
        title: 'Toggle Curved / Arch Warp controls',
        description: 'Adjust curve intensity, arc direction, and letter spacing until the balance feels razor-sharp.',
      },
      {
        step: '03',
        title: 'Export transparent PNG or vector SVG',
        description: 'Download directly or send straight into Kreathief Mockup Studio to preview on a 450GSM hoodie.',
      },
    ],
    overview: [
      'Curved and arched typography is the backbone of varsity streetwear prints, café stamps, record labels, and institutional seals. Kreathief keeps curved text live, crisp, and vector-clean so you can tweak spelling, letter spacing, or fonts at any stage.',
    ],
    faqs: [
      {
        question: 'Can I export curved text with a transparent background or as an SVG?',
        answer:
          'Yes. Both transparent PNG and scalable vector SVG exports are included free on Starter with zero watermarks.',
      },
      {
        question: 'Can I convert curved or standard text into editable vector anchor paths?',
        answer:
          'Yes. Use Convert to Vector Path in the Text toolbar to outline letterforms into editable vector paths for custom logo tweaks.',
      },
    ],
    relatedSlugs: ['text-to-svg-path', 'custom-font-poster-maker', '450gsm-hoodie-mockup'],
  },

  'text-to-svg-path': {
    slug: 'text-to-svg-path',
    category: 'tool',
    title: 'Convert Text to Editable SVG Vector Paths',
    metaTitle: 'Free Text to SVG Vector Path Converter Online — Logo Typography | Kreathief',
    metaDescription:
      'Convert any headline or custom font into editable SVG vector paths online free. Customize individual letterforms, run Boolean merges, and export outlined PDF/X files.',
    badge: 'Vector Logo Engineering',
    headline: 'Convert live typography into editable SVG vector paths.',
    subheadline:
      'Outline any wordmark into pure SVG path geometry in one click—ready for Boolean Shape Builder unions, subtractions, print-safe PDFs, and precision logo marks.',
    heroCta: 'Convert Text to Vector Free',
    editorToolParam: 'vector',
    demoType: 'vector',
    benefits: [
      {
        title: '1-Click True SVG Path Conversion',
        description:
          'Transform standard text layers into clean path layers with accurate viewBox coordinates ready for vector editing.',
        iconName: 'Code',
      },
      {
        title: 'Boolean Shape Builder Integration',
        description:
          'Unite, subtract, intersect, or exclude custom shapes with your outlined wordmark to craft bespoke ligatures and negative-space logos.',
        iconName: 'Layers',
      },
      {
        title: 'Print-Shop Safe Font Outlining',
        description:
          'Prevent missing-font disasters at commercial print shops by outlining text directly or toggling Outline Fonts inside CMYK PDF/X export.',
        iconName: 'Shield',
      },
      {
        title: 'Pure Scalable SVG Export',
        description:
          'Download crisp, lightweight SVG code that scales cleanly from 16px favicons to 10-meter highway billboards.',
        iconName: 'Download',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Type your wordmark on the canvas',
        description: 'Pick any curated studio font or upload a proprietary .ttf/.otf/.woff2 client typeface.',
      },
      {
        step: '02',
        title: 'Click Convert to Vector Path',
        description: 'Kreathief outlines your typography into an editable vector path layer in one click.',
      },
      {
        step: '03',
        title: 'Refine with Boolean tools and export SVG',
        description: 'Combine with geometric icons or export clean SVG and CMYK PDF/X print files immediately.',
      },
    ],
    overview: [
      'Every brand designer hits the moment when a live font needs custom geometric surgery—or a commercial printer demands outlined paths. Kreathief brings Illustrator-style Create Outlines directly into the browser so you can convert typography to SVG paths and export print-safe artwork with zero desktop software.',
    ],
    faqs: [
      {
        question: 'Does converting text to SVG paths keep my logo infinitely scalable?',
        answer:
          'Yes. Converted paths are pure mathematical vector curves that export as crisp SVG files at any physical or digital scale.',
      },
      {
        question: 'Can I also outline fonts automatically when exporting a CMYK PDF?',
        answer:
          'Yes. The Kreathief Export modal includes an Outline Fonts (PDF/X Safe) toggle alongside 3mm bleed and crop marks.',
      },
    ],
    relatedSlugs: ['vectorizer', 'curved-text-generator', 'cmyk-print-pdf'],
  },

  'text-photo-mask-maker': {
    slug: 'text-photo-mask-maker',
    category: 'tool',
    title: 'Photo Inside Text Clipping Mask Generator',
    metaTitle: 'Free Photo Inside Text Generator — Non-Destructive Text Clipping Mask | Kreathief',
    metaDescription:
      'Put any photo, cityscape, texture, or fire inside giant bold display letters online free with non-destructive pan-and-zoom crop controls.',
    badge: 'Editorial Text Masking',
    headline: 'Clip any photo or texture directly inside bold display text.',
    subheadline:
      'Create magazine-cover headlines, tour titles, and streetwear graphics by placing photos inside typography with non-destructive pan, zoom, and framing.',
    heroCta: 'Clip Photo Inside Text Free',
    editorToolParam: 'text',
    demoType: 'styles',
    benefits: [
      {
        title: '1-Click Clip Photo Inside Text',
        description:
          'Select any bold headline in the Text toolbar, choose your image, and immediately mask it cleanly inside the letterforms.',
        iconName: 'Image',
      },
      {
        title: 'Non-Destructive Pan & Zoom Crop Overlay',
        description:
          'Reposition and scale the photo inside your text interactively until the exact focal point shines through every letter.',
        iconName: 'Crop',
      },
      {
        title: 'Works With Shape Clipping Masks Too',
        description:
          'Drag photos into circles, organic blobs, editorial arches, or custom vector frames using the same fluid workflow.',
        iconName: 'Layers',
      },
      {
        title: 'Crisp Transparent PNG & Poster Export',
        description:
          'Export masked typography on transparent backgrounds for merch prints or keep building full posters around it.',
        iconName: 'Download',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Set your bold display headline',
        description: 'Pick a heavy geometric or condensed font and size your headline across the canvas.',
      },
      {
        step: '02',
        title: 'Click Clip Photo Inside Text',
        description: 'Upload a cityscape, metallic foil, fire, or portrait photo directly from your device.',
      },
      {
        step: '03',
        title: 'Pan, zoom, and export',
        description: 'Fine-tune photo framing inside the interactive crop overlay and export at full 4K resolution.',
      },
    ],
    overview: [
      'Putting textures, cityscapes, or portraits inside heavyweight display lettering is one of the fastest ways to elevate concert posters, editorial covers, and streetwear drops. Kreathief handles text clipping masks non-destructively in your browser with interactive pan-and-zoom framing.',
    ],
    faqs: [
      {
        question: 'Can I move and zoom the photo inside the letters after clipping?',
        answer:
          'Yes. Clicking Clip Photo Inside Text opens the interactive Mask Pan & Crop overlay so you can drag and zoom the image cleanly inside your typography.',
      },
      {
        question: 'Can I export masked text with a transparent background?',
        answer:
          'Yes. Toggle transparent background in Export to download masked headlines ready for hoodies, thumbnails, or web heroes.',
      },
    ],
    relatedSlugs: ['afrobeats-poster-maker', 'curved-text-generator', 'youtube-thumbnail-maker'],
  },

  'ai-backdrop-swap': {
    slug: 'ai-backdrop-swap',
    category: 'tool',
    title: 'AI Studio Backdrop Swap with Contact Shadows',
    metaTitle: 'Free AI Product Backdrop Swap — Marble, Stone & Neon Concrete | Kreathief',
    metaDescription:
      'Replace product photo backgrounds with Studio Stone, Carrara Marble, Walnut Wood, or Neon Concrete in 1 click—with automatic directional contact shadows and lighting match.',
    badge: 'Grounded Product Staging',
    headline: 'Swap product backdrops with real shadows and lighting match.',
    subheadline:
      'Place isolated products onto Studio Stone, Carrara Marble, Walnut Wood, Neon Concrete, Obsidian Slate, or Sunlit Plaster while casting realistic floor shadows automatically.',
    heroCta: 'Swap Backdrop Free',
    editorToolParam: 'rmbg',
    demoType: 'bg_remove',
    benefits: [
      {
        title: '6 Calibrated Studio Surface Presets',
        description:
          'Switch instantly between Studio Stone, Carrara Marble, Walnut Wood, Neon Concrete, Obsidian Slate, and Sunlit Plaster.',
        iconName: 'Sparkles',
      },
      {
        title: 'Automatic Directional Contact Shadows',
        description:
          'Casts a grounded ambient occlusion + directional shadow directly beneath your cutout so products never float unnaturally.',
        iconName: 'Cube',
      },
      {
        title: 'Automatic Color-Temperature Harmonization',
        description:
          'Subtly matches product warmth, exposure, and contrast to the chosen backdrop so the composite feels shot in one studio.',
        iconName: 'Wand',
      },
      {
        title: 'Zero Expensive Physical Prop Shoots',
        description:
          'Produce cohesive eCommerce catalog scenes for perfumes, skincare, footwear, and gadgets in seconds.',
        iconName: 'Download',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Drop your product photo on canvas',
        description: 'Upload a cutout PNG or click Remove BG to isolate your product in 1 click.',
      },
      {
        step: '02',
        title: 'Open Backdrop Swap in the Image toolbar',
        description: 'Pick Marble, Stone, Walnut Wood, Neon Concrete, Obsidian Slate, or Sunlit Plaster.',
      },
      {
        step: '03',
        title: 'Export high-res catalog or ad visuals',
        description:
          'Keep editing headlines and badges around your grounded product scene or export straight to Shopify.',
      },
    ],
    overview: [
      'Most background changers simply paste a sharp cutout onto a stock photo, leaving an unmistakable floating sticker look. Kreathief AI Backdrop Swap pairs architectural surface presets with automatic floor contact shadows and color-temperature matching so products look physically photographed on set.',
    ],
    faqs: [
      {
        question: 'Are the generated contact shadow and backdrop layers editable afterward?',
        answer:
          'Yes. The backdrop surface and floor contact shadow are added as separate editable canvas layers so you can adjust opacity, blur, or scale freely.',
      },
      {
        question: 'Does Backdrop Swap work with my own product photos?',
        answer:
          'Yes. Upload any product photo, remove its background in 1 click, and apply any studio backdrop preset immediately.',
      },
    ],
    relatedSlugs: ['background-remover', 'product-staging', '3d-packaging-mockup-generator'],
  },

  '3d-packaging-mockup-generator': {
    slug: '3d-packaging-mockup-generator',
    category: 'tool',
    title: 'UV-Wrapped 3D Box, Bottle & Pouch Mockup Tool',
    metaTitle: 'Free 3D Packaging Mockup Generator — Boxes, Bottles, Jars & Cans | Kreathief',
    metaDescription:
      'Wrap label artwork cleanly onto perspective-accurate 3D shipping boxes, perfume bottles, cosmetic jars, beverage cans, and coffee pouches powered by SimReady 3D geometry.',
    badge: 'SimReady 3D Packaging',
    headline: 'Perspective-accurate 3D packaging mockups in your browser.',
    subheadline:
      'Drop packaging labels onto clean corrugated boxes, glass dropper bottles, aluminum cans, ceramic jars, and stand-up pouches with real cylindrical wrap and studio specular light.',
    heroCta: 'Create 3D Packaging Mockup',
    editorToolParam: 'mockup',
    demoType: 'mockup',
    benefits: [
      {
        title: '6 Flagship SimReady 3D Packaging Blanks',
        description:
          'Covers mailer boxes, beverage cans, amber glass dropper bottles, cosmetic jars, stand-up coffee pouches, and luxury rigid cartons.',
        iconName: 'Cube',
      },
      {
        title: 'Real Perspective & Cylindrical Surface Wrap',
        description:
          'Labels curve accurately around bottles and fold cleanly along box edges with specular highlights intact.',
        iconName: 'Maximize',
      },
      {
        title: 'Interactive 360-Degree Camera Spin',
        description:
          'Inspect packaging from any angle inside the built-in 3D viewer and stamp the exact hero perspective onto your poster.',
        iconName: 'RefreshCw',
      },
      {
        title: 'Client Proofing & 4K Export',
        description:
          'Export transparent packaging renders or send an approval proof URL before ordering physical die-cut runs.',
        iconName: 'Download',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Open SimReady 3D Packaging in Mockup Studio',
        description: 'Pick a box, bottle, can, jar, or stand-up pouch blank suited to your product line.',
      },
      {
        step: '02',
        title: 'Apply your flat label or logo artwork',
        description: 'Upload PNG or SVG label art and adjust wrap scale, surface finish, and studio lighting.',
      },
      {
        step: '03',
        title: 'Export 4K still or 360-degree turntable clip',
        description: 'Download crisp stills for Shopify/Amazon or record a smooth 5-second spinning showcase clip.',
      },
    ],
    overview: [
      'CPG, skincare, coffee, and beverage founders should not have to hire a 3D Blender agency just to preview a new label SKU. Kreathief turns clean physical packaging geometry into instant browser-native mockups with accurate shadows, highlights, and 360-degree turntable video export.',
    ],
    faqs: [
      {
        question: 'Can I rotate 3D packaging props to custom angles before adding them to my poster?',
        answer:
          'Yes. Kreathief Interactive 3D Props let you orbit any supported GLB object to the exact angle you want and stamp a crisp transparent WebP onto your artboard.',
      },
      {
        question: 'Can I export a spinning video of my 3D packaging mockup?',
        answer:
          'Yes. Use 360-Degree Turntable Video Export to render a 5-second spinning WebM/MP4 showcase clip sized for Reels and TikTok Shop.',
      },
    ],
    relatedSlugs: ['360-turntable-mockup-video', 'shopify-mockup-pack', 'ai-backdrop-swap'],
  },

  '360-turntable-mockup-video': {
    slug: '360-turntable-mockup-video',
    category: 'tool',
    title: '360-Degree Spinning Mockup Reel Exporter',
    metaTitle: 'Free 360-Degree Spinning 3D Mockup Video Generator for Reels & TikTok | Kreathief',
    metaDescription:
      'Turn any 3D product or packaging mockup into a smooth 5-second 360-degree animated turntable clip (9:16 Reels, 1:1 Square, 4:5 Feed) directly in your browser.',
    badge: 'Motion Showcase Export',
    headline: 'Export 360-degree spinning mockup videos for Reels and TikTok.',
    subheadline:
      'Transform static 3D mockups into smooth 5-second orbital turntable clips sized for 9:16 Instagram Reels, TikTok Shop, and 1:1 product carousels—rendered right in your browser.',
    heroCta: 'Record 360 Turntable Clip',
    editorToolParam: 'mockup',
    demoType: 'mockup',
    benefits: [
      {
        title: 'Direct WebGL 360-Degree Orbit Recorder',
        description:
          'Captures silky 30fps full-rotation video directly from the interactive 3D mockup stage with zero desktop video editors.',
        iconName: 'Zap',
      },
      {
        title: 'Built for 9:16 Reels, 1:1 Store & 4:5 Feed',
        description:
          'Choose social-ready aspect ratios so your spinning product fills mobile screens cleanly without awkward cropping.',
        iconName: 'Maximize',
      },
      {
        title: 'Consistent Studio Lighting Rig',
        description:
          'Soft key and rim lights sweep smoothly across your artwork as the model rotates to highlight finish and craft.',
        iconName: 'Sparkles',
      },
      {
        title: 'Zero Watermarks, Commercial Rights',
        description:
          'Publish spinning showcase videos directly to paid social ads, Shopify product videos, and TikTok Shop.',
        iconName: 'Download',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Load a 3D mockup and apply your design',
        description:
          'Open any 3D packaging or garment viewer inside Kreathief Mockup Studio and place your brand artwork.',
      },
      {
        step: '02',
        title: 'Pick your target aspect ratio (9:16, 1:1, or 4:5)',
        description: 'Select Reels vertical, square storefront, or feed portrait framing inside Pro Workflows.',
      },
      {
        step: '03',
        title: 'Export your 5-second 360-degree clip',
        description: 'Click Record 360 Turntable and download your finished showcase clip straight to your device.',
      },
    ],
    overview: [
      'Short spinning product videos consistently outperform static flat-lays on TikTok Shop, Instagram Reels, and Shopify product pages. Kreathief includes a built-in WebGL 360-degree turntable recorder so brands can export motion product teasers in seconds.',
    ],
    faqs: [
      {
        question: 'How long is the exported 360-degree turntable video?',
        answer:
          'Turntable clips render a clean, seamless 5-second full 360-degree rotation optimized for looping Reels, TikToks, and Shopify galleries.',
      },
      {
        question: 'Do I need After Effects or Blender to make spinning mockup videos?',
        answer: 'No. Everything renders and records directly inside your web browser using Kreathief WebGL 3D stage.',
      },
    ],
    relatedSlugs: ['3d-packaging-mockup-generator', 'shopify-mockup-pack', 'image-to-video'],
  },

  'custom-font-poster-maker': {
    slug: 'custom-font-poster-maker',
    category: 'tool',
    title: 'Custom Font Upload (.TTF / .OTF / .WOFF2) Designer',
    metaTitle: 'Free Graphic Designer With Custom Font Upload (.TTF, .OTF, .WOFF2) | Kreathief',
    metaDescription:
      'Upload custom .ttf, .otf, .woff, and .woff2 brand fonts for free—no paywall. Fine-tune variable font weights from 100 to 900 and export 4K PNG, SVG, or CMYK PDF.',
    badge: 'Zero-Paywall Brand Fonts',
    headline: 'Upload custom .TTF, .OTF, and .WOFF2 fonts—free forever.',
    subheadline:
      'Stop paying monthly subscriptions just to upload your client typeface. Load proprietary brand fonts instantly via the FontFace API with variable weight sliders from 100 to 900.',
    heroCta: 'Upload Custom Font Free',
    editorToolParam: 'text',
    demoType: 'styles',
    benefits: [
      {
        title: 'Free Custom Font Uploads (No Pro Paywall)',
        description:
          'Unlike Canva, Kreathief unlocks unlimited custom .ttf, .otf, .woff, and .woff2 font uploads starting on the free Starter plan.',
        iconName: 'Sparkles',
      },
      {
        title: 'Smooth Variable Weight Slider (100–900)',
        description:
          'Dial exact optical weight across variable fonts directly from the Text toolbar with instant live canvas preview.',
        iconName: 'Sliders',
      },
      {
        title: 'Persistent Local Font Library',
        description:
          'Uploaded fonts persist automatically across sessions so your agency client typefaces stay ready whenever you return.',
        iconName: 'Lock',
      },
      {
        title: 'Live Hover Font Preview & Smart Pairings',
        description:
          'Preview any font on canvas just by hovering its name, or apply 1-click Editorial, Streetwear, Church, and Corporate pairings.',
        iconName: 'Layers',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Open the Font Picker in the Text toolbar',
        description: 'Select any text layer on your canvas and open the compact Font Picker dropdown.',
      },
      {
        step: '02',
        title: 'Click Upload Font (.ttf / .otf / .woff2)',
        description: 'Choose your local font file—Kreathief registers it immediately via the browser FontFace API.',
      },
      {
        step: '03',
        title: 'Adjust variable weight and export cleanly',
        description: 'Fine-tune weight, tracking, and line height, then export PNG, SVG, or font-outlined CMYK PDF/X.',
      },
    ],
    overview: [
      'Locking custom font uploads behind paid team plans is one of the biggest frustrations for freelance brand designers and small agencies. Kreathief gives every user native .ttf, .otf, .woff, and .woff2 font uploads plus variable font weight sliders on the free plan.',
    ],
    faqs: [
      {
        question: 'Which custom font file formats does Kreathief support?',
        answer: 'Kreathief supports .ttf (TrueType), .otf (OpenType), .woff, and .woff2 font files up to 5MB each.',
      },
      {
        question: 'Are my uploaded client fonts shared publicly with other users?',
        answer:
          'No. Uploaded fonts load locally inside your browser workspace and remain private to your design workflow.',
      },
    ],
    relatedSlugs: ['text-to-svg-path', 'curved-text-generator', 'cmyk-print-pdf'],
  },

  'brand-kit-mockup-generator': {
    slug: 'brand-kit-mockup-generator',
    category: 'tool',
    title: 'Upload Logo to 10-Piece Brand Kit Mockups',
    metaTitle: 'Free 1-Click 10-Piece Brand Kit Mockup Generator — Upload Logo | Kreathief',
    metaDescription:
      'Drop one transparent logo and instantly generate a cohesive 10-piece brand identity showcase: 450GSM hoodie, tee, cap, tote, box, mug, iPhone, billboard, card, and sticker.',
    badge: '10-Piece Identity Showcase',
    headline: 'Drop one logo. Generate a 10-piece brand mockup kit.',
    subheadline:
      'Present client brand identities like a world-class agency in one click—automatically populating hoodie, tee, cap, tote, box, mug, iPhone, billboard, business card, and sticker mockups.',
    heroCta: 'Generate 10-Piece Brand Kit',
    editorToolParam: 'mockup',
    demoType: 'mockup',
    benefits: [
      {
        title: '10 Cohesive Brand Touchpoints in 1 Click',
        description:
          'Instantly stage your mark across 450GSM Hoodie, Boxy Tee, Cap, Tote Bag, Mailer Box, Ceramic Mug, iPhone, Billboard, Business Card, and Die-Cut Vinyl Sticker.',
        iconName: 'Grid',
      },
      {
        title: 'Matched Brand Palette & Lighting',
        description:
          'Synchronizes your Brand Kit primary and accent hex colors across the entire 10-piece presentation automatically.',
        iconName: 'Sparkles',
      },
      {
        title: 'Built for Agency Proposals & Behance Case Studies',
        description: 'Turn a solo logo concept into a full commercial identity presentation in under 60 seconds.',
        iconName: 'Layers',
      },
      {
        title: 'One-Click Proof Link & ZIP Download',
        description:
          'Send clients a view-only proof link or download all 10 high-resolution PNG mockups in a clean ZIP folder.',
        iconName: 'Download',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Upload your transparent logo mark',
        description: 'Drop an SVG or transparent PNG logo into Mockup Pro Workflows -> 10-Piece Brand Kit.',
      },
      {
        step: '02',
        title: 'Preview all 10 matched brand surfaces',
        description: 'Inspect apparel, packaging, print collateral, outdoor billboard, and mobile device applications.',
      },
      {
        step: '03',
        title: 'Export the full presentation pack',
        description: 'Download individual 4K renders, a bundled ZIP archive, or copy a client approval link.',
      },
    ],
    overview: [
      'Clients rarely approve a logo floating alone on a white slide—they approve the brand world they can picture it living in. Kreathief 10-Piece Brand Kit Generator transforms a single uploaded logo into a cohesive multi-surface brand presentation in seconds.',
    ],
    faqs: [
      {
        question: 'Which 10 mockups are included in the 1-Click Brand Kit?',
        answer:
          'The kit generates a 450GSM hoodie, boxy t-shirt, structured cap, canvas tote bag, shipping mailer box, ceramic mug, iPhone screen, street billboard, business card, and die-cut vinyl sticker.',
      },
      {
        question: 'Can I tweak individual mockups after generating the 10-piece kit?',
        answer:
          'Yes. Click any piece in the kit to open it directly in Mockup Studio for fine placement, finish, or colorway adjustments.',
      },
    ],
    relatedSlugs: ['450gsm-hoodie-mockup', 'shopify-mockup-pack', '3d-packaging-mockup-generator'],
  },

  'transparent-png-human-cutouts': {
    slug: 'transparent-png-human-cutouts',
    category: 'tool',
    title: 'Anti-Slop Transparent Human Cutouts Library',
    metaTitle: 'Free Transparent PNG Human Cutouts — Diverse Editorial & Matte 3D | Kreathief',
    metaDescription:
      'Access curated multi-ethnic editorial and tactile matte 3D transparent human cutouts—African, Diaspora, and Global professionals with crisp hair matting and zero AI plastic skin.',
    badge: 'Anti-Slop Cutout Moat',
    headline: 'Transparent human cutouts without the plastic AI slop.',
    subheadline:
      'Browse multi-ethnic editorial portraits and tactile matte 3D characters across 25 commercial domains—hair-safe matted, hand-checked, and ready to ground with 1-click shadows.',
    heroCta: 'Browse Human Cutouts Free',
    editorToolParam: 'elements',
    demoType: 'bg_remove',
    benefits: [
      {
        title: 'Natural Skin Texture, Zero Waxy AI Sheen',
        description:
          'Shot and curated with neutral 5600K studio lighting and natural pores—never glossy plastic faces or mangled hands.',
        iconName: 'Sparkles',
      },
      {
        title: 'True Global & African/Diaspora Representation',
        description:
          'Includes dedicated African/Diaspora editorial personas, Global multi-ethnic casting, and Matte 3D character tracks across 25 industries.',
        iconName: 'Globe',
      },
      {
        title: '1-Click Floor Contact Shadow & Color Match',
        description:
          'Automatically ground any dropped human cutout onto your flyer with realistic directional shadows and background warmth matching.',
        iconName: 'Wand',
      },
      {
        title: 'Hair-Safe Braids, Locs & Afros Matting',
        description:
          'Engineered with portrait-grade BiRefNet edge decontamination so dark natural hair and white lab coats stay clean on any background.',
        iconName: 'Shield',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Open Elements -> Human Cutouts in the Studio',
        description:
          'Filter by profession, pose, or visual track (Afro Editorial, Global Editorial, or Tactile Matte 3D).',
      },
      {
        step: '02',
        title: 'Click to drop onto your poster or thumbnail',
        description: 'Every cutout drops in crisp vertical 3:4 portrait resolution with clean alpha edges.',
      },
      {
        step: '03',
        title: 'Ground with 1-click shadow and color match',
        description: 'Click Contact Shadow and Match Color Temp in the Image toolbar so the subject blends seamlessly.',
      },
    ],
    overview: [
      'Designers across Reddit and stock marketplaces constantly complain about generic, waxy AI people with extra fingers and zero authentic cultural diversity. Kreathief solves this with a curated library of transparent human cutouts engineered for real commercial flyers, church posters, fintech ads, healthcare campaigns, and YouTube thumbnails.',
    ],
    faqs: [
      {
        question: 'Can I use Kreathief human cutouts in commercial client posters and ads?',
        answer:
          'Yes. All curated cutouts include clear commercial licensing details accessible anytime inside the Asset License Drawer.',
      },
      {
        question: 'How do I stop human cutouts from looking pasted onto my background?',
        answer:
          'Select the cutout and click Auto Contact Shadow and Match Color Temp in the Image toolbar to ground lighting and floor shadows in 1 click.',
      },
    ],
    relatedSlugs: ['church-flyer-maker', 'youtube-thumbnail-maker', 'fintech-ad-banner-maker'],
  },

  'print-dpi-preflight-checker': {
    slug: 'print-dpi-preflight-checker',
    category: 'tool',
    title: '300 DPI Print & DTF Artwork Preflight Checker',
    metaTitle: 'Free 300 DPI Print & DTF Artwork Preflight Checker Online | Kreathief',
    metaDescription:
      'Check if your PNG logo or poster artwork meets 300 DPI print standards for DTF transfers, screen printing, embroidery, and CMYK flyers before you print.',
    badge: 'Print Production Preflight',
    headline: 'Verify 300 DPI artwork before paying for print or DTF runs.',
    subheadline:
      'Catch blurry 72 DPI exports, missing 3mm bleed areas, and out-of-gamut RGB neon colors before sending files to your apparel printer or commercial press.',
    heroCta: 'Run Print Preflight Free',
    editorToolParam: 'cmyk-pdf',
    demoType: 'resize',
    benefits: [
      {
        title: 'Automatic Effective DPI Calculation',
        description:
          'Computes true pixels-per-inch against your exact physical print width for chest prints, back graphics, business cards, and A4 flyers.',
        iconName: 'Shield',
      },
      {
        title: 'DTF, Screen Print & Embroidery Readiness',
        description:
          'Flags soft edges or undersized uploads inside Mockup Studio and points you directly to 2x AI Upscale when needed.',
        iconName: 'Check',
      },
      {
        title: 'Real ICC CMYK Gamut Warning',
        description:
          'Highlights neon RGB pixels that will shift duller on offset CMYK paper using FOGRA39, SWOP, and GRACoL profiles.',
        iconName: 'Sparkles',
      },
      {
        title: '3mm Bleed, Crop Marks & Outlined Fonts',
        description:
          'Export commercial PDF/X files with international 3mm bleed, trim marks, and outlined fonts straight from the browser.',
        iconName: 'Download',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Upload your artwork or poster file',
        description: 'Drop any PNG, JPG, WebP, or open your active Kreathief artboard for instant inspection.',
      },
      {
        step: '02',
        title: 'Inspect DPI grade and CMYK gamut warnings',
        description: 'Verify effective 300 DPI sharpness and soft-proof out-of-gamut RGB highlights.',
      },
      {
        step: '03',
        title: 'Upscale or export print-ready CMYK PDF/X',
        description: 'Fix low-res files with AI Upscale 2x and export a press-ready PDF with 3mm bleed and crop marks.',
      },
    ],
    overview: [
      'Nothing burns agency margin faster than reprinting 500 flyers or 100 hoodies because a client sent a 72 DPI WhatsApp screenshot. Kreathief integrates print DPI preflight, ICC CMYK gamut scanning, and 3mm PDF/X export directly into your design workflow.',
    ],
    faqs: [
      {
        question: 'What DPI do I need for crisp DTF transfers and screen printing?',
        answer:
          'Commercial DTF and screen printers recommend at least 300 DPI at actual print dimensions (for example, 3600px wide for a 12-inch back print).',
      },
      {
        question: 'Can Kreathief rescue a low-DPI client logo?',
        answer:
          'Yes. Use Kreathief SVG Vectorizer for clean flat logos or AI Upscale 2x/4x for raster illustrations directly inside the editor.',
      },
    ],
    relatedSlugs: ['cmyk-print-pdf', '450gsm-hoodie-mockup', 'vectorizer'],
  },

  'fintech-ad-banner-maker': {
    slug: 'fintech-ad-banner-maker',
    category: 'tool',
    title: 'Fintech, SaaS & Paid Social Ad Banner Maker',
    metaTitle: 'Free Fintech & SaaS Paid Social Ad Banner Maker Online | Kreathief',
    metaDescription:
      'Create high-converting fintech, B2B SaaS, and Meta/LinkedIn ad banners with editable AI layouts, Brand Kit DNA lock, Swiss grids, and multi-format export.',
    badge: 'Performance Marketing Studio',
    headline: 'Ship agency-grade fintech and SaaS ad creatives in minutes.',
    subheadline:
      'Generate 3 editable creative directions from one brief, lock your Brand Kit colors and typography, and resize winning ads across LinkedIn, Meta, X, and Display banners.',
    heroCta: 'Create Ad Creative Free',
    editorToolParam: 'assistant',
    demoType: 'styles',
    benefits: [
      {
        title: '3 Creative Directions From One Brief',
        description:
          'Preview Swiss Editorial, Bold Streetwear, and Luxury Minimal concepts before expanding your favorite into full editable layers.',
        iconName: 'Sparkles',
      },
      {
        title: 'Zero Text Overlap & Clean Swiss Hierarchy',
        description:
          'Built-in layout auditing protects margins, stat callouts, and CTA buttons so paid ads look sharp on every feed.',
        iconName: 'Grid',
      },
      {
        title: 'Strict Brand Kit DNA Enforcement',
        description:
          'Ensure every growth experiment strictly obeys your startup hex palette, WCAG text contrast, logo placement, and fonts.',
        iconName: 'Shield',
      },
      {
        title: 'Surgical Pin Edits Without Re-Rolling',
        description:
          'Drop a pin on any badge or device cutout and request an instant tweak without touching the rest of your approved ad.',
        iconName: 'Wand',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Describe your product offer and target audience',
        description: 'Enter your headline metric, pricing hook, or compliance badge inside AI Creative Director.',
      },
      {
        step: '02',
        title: 'Pick a direction and apply Brand DNA Lock',
        description: 'Choose from 3 instant layout directions and fine-tune typography, charts, or 3D device cutouts.',
      },
      {
        step: '03',
        title: 'Resize and export across all paid channels',
        description:
          'Download 1:1 Meta feeds, 9:16 Stories, 1200x628 LinkedIn link cards, and 4K PNGs with zero watermarks.',
      },
    ],
    overview: [
      'Growth teams at African and global fintechs burn weeks waiting on static banner resizes and ad copy iterations. Kreathief turns a product brief into multi-layer, Brand-DNA-locked creatives that performance marketers can remix, A/B test, and export across every ad placement in minutes.',
    ],
    faqs: [
      {
        question: 'Are AI-generated fintech ads editable if compliance requires a disclaimer change?',
        answer:
          'Yes. Unlike flat image generators, Kreathief generates real text, shape, and cutout layers so legal and marketing teams can edit every word in seconds.',
      },
      {
        question: 'Can I share ad variations with my founder or client for approval?',
        answer: 'Yes. Generate a zero-login client review link or a 1-click Remix link directly from the Share modal.',
      },
    ],
    relatedSlugs: ['linkedin-carousel-maker', 'ai-brand-poster-maker', 'smart-resize'],
  },

  'static-ad-batch-generator': {
    slug: 'static-ad-batch-generator',
    category: 'tool',
    title: 'Static Ad Batch Generator (12 Meta & IG Angles)',
    metaTitle: 'Free Meta & Instagram Static Ad Batch Generator (12 Editable Angles) | Kreathief',
    metaDescription:
      'Turn 1 product photo, headline, and offer price into 12 editable high-ROAS Meta and Instagram static ad angles (4:5, 1:1, 9:16) with 5 visual styles, WCAG checks, and Meta Ads CSV ZIP export.',
    badge: 'Performance Ad Studio · 0 Credits',
    headline: 'Turn 1 product photo into 12 editable Meta & IG ad angles in 1 click.',
    subheadline:
      'Generate Us-vs-Them comparisons, 5-Star Social Proof, 3-Benefit Stacks, Price Anchors, Founder Notes, and 9:16 Story Drops — every text layer stays 100% editable with zero image regen.',
    heroCta: 'Launch 12-Ad Batch Studio',
    editorToolParam: 'ad-batch',
    demoType: 'styles',
    benefits: [
      {
        title: '12 Proven Direct-Response Frameworks',
        description:
          'Covers Hero Offer, Us vs. Old Way, 3-Feature Callout, 5-Star Social Proof, Bold Proof Metric, Founder Note, Problem-Solution, 9:16 Story Drop, 4-Spec Bento, Price Anchor, Reels Spotlight, and Minimal Editorial.',
        iconName: 'Grid',
      },
      {
        title: '1-Click Multi-Style Switcher',
        description:
          'Instantly restyle all 12 ads across Obsidian DTC, Swiss Chalk, Streetwear Drop, Editorial Sand, Cobalt Performance, or your locked Brand Kit.',
        iconName: 'Sparkles',
      },
      {
        title: 'Meta Ads Manager & Scheduler CSV Included',
        description:
          'Every ZIP download ships with all 12 crisp PNGs plus an RFC-4180 meta-ads-copy.csv ready for Meta Ads Manager, Postiz, Mixpost, or Buffer.',
        iconName: 'Download',
      },
      {
        title: '100% Editable Layers ($0 Regen)',
        description:
          'Open any single ad or all 12 side-by-side on the Kreathief canvas to tweak copy, swap prices, or add 3D mascots without re-rolling AI images.',
        iconName: 'Wand',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Drop 1 product photo and your offer price',
        description: 'Upload a local photo, pull from your active canvas, or pick a 450GSM mockup or 3D mascot.',
      },
      {
        step: '02',
        title: 'Switch visual styles and preview all 12 angles',
        description: 'Filter by 4:5 Feed, 1:1 Square, or 9:16 Stories with deterministic WCAG contrast verification.',
      },
      {
        step: '03',
        title: 'Export 12 PNGs + Meta CSV or edit live',
        description:
          'Download the complete campaign ZIP or load all 12 artboards side-by-side inside Kreathief Studio.',
      },
    ],
    overview: [
      'Winning Meta and TikTok paid social campaigns require constant creative testing across multiple positioning angles and visual styles. Kreathief Static Ad Batch Studio replaces flat AI ad slop with 12 structured, editable direct-response layouts built in seconds at zero credit cost.',
    ],
    faqs: [
      {
        question: 'Are all 12 static ad angles free and editable?',
        answer:
          'Yes. Static Ad Batch Studio runs at 0 AI credits on Kreathief Starter with full layer editing, zero watermarks, and commercial ad rights.',
      },
      {
        question: 'Which ad placements are included?',
        answer:
          'Each 12-ad batch includes 4:5 Feed (1080x1350), 1:1 Square/Carousel (1080x1080), and safe-zone-locked 9:16 Stories/Reels (1080x1920).',
      },
    ],
    relatedSlugs: ['fintech-ad-banner-maker', '450gsm-hoodie-mockup', 'smart-resize'],
  },

  'free-3d-mascots': {
    slug: 'free-3d-mascots',
    category: 'tool',
    title: '300 Free Studio 3D Mascot Cutouts',
    metaTitle: '300 Free Transparent 3D Mascot PNG & WebP Cutouts (Commercial Use) | Kreathief',
    metaDescription:
      'Browse 300 blind-box matte-vinyl 3D brand mascots across 12 packs (Tech & AI, Streetwear, Lagos & Africa Culture, Sports, Music/DJ, Science & Medicine, Food, Holidays, Fantasy, Living Props) — transparent 512x512 cutouts ready for posters and mockups.',
    badge: '300 Transparent 3D Cutouts',
    headline: '300 studio-matted 3D brand mascots ready to drop on any canvas.',
    subheadline:
      'Pop Mart matte-vinyl quality across 12 packs including Tech & AI, Streetwear, Lagos/Africa Culture (Agbada Lion, Gele Leopard, Danfo Monkey, Jollof Cheetah), Sports, Music/DJ, Science/Space, Holidays, and Living Props.',
    heroCta: 'Browse 300 3D Mascots Free',
    editorToolParam: 'elements',
    demoType: 'styles',
    benefits: [
      {
        title: 'Clean Neural-Matted Alpha Edges',
        description:
          'Every mascot is GPU-matted with white-halo decontamination and visually audited on dark checkerboards so zero white fringes appear on dark posters.',
        iconName: 'Sparkles',
      },
      {
        title: 'Exclusive Lagos, Africa & Global Packs',
        description:
          'Featuring Agbada King Lion, Owambe Gold Gele Leopard, Kente Elephant, Danfo Monkey, Smoky Jollof Cheetah, Suya Rhino, plus Tokyo, Paris, London, and Rio mascots.',
        iconName: 'Grid',
      },
      {
        title: '1-Click Contact Shadow Grounding',
        description:
          'Pair any 3D mascot with Kreathief automatic directional contact shadows and color temperature matching so cutouts sit naturally inside your scene.',
        iconName: 'Wand',
      },
      {
        title: '100% Commercial Use on Starter',
        description:
          'Use across client posters, streetwear tees, app onboarding, YouTube thumbnails, and Meta ads with zero attribution lock-in.',
        iconName: 'Shield',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Open Elements inside Kreathief Studio',
        description:
          'Browse all 12 dedicated 3D Mascot packs or search by keyword (e.g. Agbada, football, DJ, astronaut, barista, knight).',
      },
      {
        step: '02',
        title: 'Drop onto any poster, ad, or 450GSM mockup',
        description: 'Scale crisply with clean alpha transparency and optional 1-click floor contact shadows.',
      },
      {
        step: '03',
        title: 'Export 4K PNG, SVG, PSD, or CMYK PDF',
        description: 'Download watermark-free production files ready for print, web, or social campaigns.',
      },
    ],
    overview: [
      'Most 3D asset marketplaces charge $29+/month for generic clay shapes with zero cultural diversity. Kreathief ships 300 studio-matted matte-vinyl 3D mascots across 12 flagship packs spanning startups, sports, music/DJ, science/medicine, esports, Lagos & global culture, holidays, and living product icons directly inside the browser editor.',
    ],
    faqs: [
      {
        question: 'Are the 300 3D mascots transparent cutouts?',
        answer:
          'Yes. Every mascot is a clean 512x512 RGBA transparent WebP cutout with halo-free edges, ready to drop onto dark or light designs.',
      },
      {
        question: 'Can I use these mascots on client flyers, hoodies, and paid ads?',
        answer: 'Yes. Full commercial usage is included on Kreathief Starter ($0 forever) and Studio Pro.',
      },
    ],
    relatedSlugs: ['450gsm-hoodie-mockup', 'static-ad-batch-generator', 'church-flyer-maker'],
  },

  'launch-video-maker': {
    slug: 'launch-video-maker',
    category: 'tool',
    title: '1-Click Launch Video & Motion.md Studio',
    metaTitle: 'Free Product Launch Video Maker & Motion.md Studio in Browser | Kreathief',
    metaDescription:
      'Turn 1 product URL or brief into a 16:9 Launch Film, 9:16 Vertical Reel, 4-Look Outfit Transition, and frame-synced procedural sound kit exported as H.264 MP4 right in your browser.',
    badge: 'Motion.md + 0-Credit SFX',
    headline: 'Ship sound-synced product launch films directly from your browser.',
    subheadline:
      'Paste a URL or brief to generate a 6-piece Launch Drop (16:9 film, 9:16 reel, feed post, X header, PH card, 450GSM mockup) with 0-credit procedural sound kits and real editable scenes.',
    heroCta: 'Create Launch Video Free',
    editorToolParam: 'launch-drop',
    demoType: 'styles',
    benefits: [
      {
        title: 'Procedural Frame-Synced SFX (0 Credits)',
        description:
          'Synthesize Swiss Minimal, Streetwear Bass, SaaS Crisp, or Cinematic Riser sound effects 100% in code locked to every layer entrance frame.',
        iconName: 'Zap',
      },
      {
        title: '4-Look Outfit & Drop Transition Preset',
        description:
          'Drop 4 garment photos or colorway mockups to export beat-synced 9:16 TikTok and Instagram Reels transitions with $0 video API cost.',
        iconName: 'Sparkles',
      },
      {
        title: 'Portable Motion.md Spec & Editable Scenes',
        description:
          'Every scene stays editable as native Kreathief artboards — change a headline, swap a logo, and re-export H.264 MP4 or Lottie JSON in seconds.',
        iconName: 'Grid',
      },
      {
        title: 'Scheduler-Ready Launch ZIP',
        description:
          'Includes high-res PNGs, Motion.md scripts, and a social-schedule.csv ready for Postiz, Mixpost, or Buffer.',
        iconName: 'Download',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Paste your product URL or short brief',
        description: 'Open 1-Click Launch Drop inside Kreathief Studio and lock your Brand Kit colors and fonts.',
      },
      {
        step: '02',
        title: 'Attach a free Procedural Sound Kit',
        description: 'Sync frame-accurate whooshes, clicks, or 808 drops to your timeline with 0 credits.',
      },
      {
        step: '03',
        title: 'Export H.264 MP4 or full Launch ZIP',
        description: 'Download 16:9 X/YouTube films, 9:16 TikTok/Reels videos, and social-schedule.csv in one click.',
      },
    ],
    overview: [
      'Black-box AI video generators warp product logos and misspell taglines. Kreathief Launch Video Studio combines portable Motion.md shot blueprints, editable typography layers, and 0-credit procedural WebAudio SFX so founders ship crisp launch films in minutes.',
    ],
    faqs: [
      {
        question: 'Does the browser MP4 export include sound effects?',
        answer:
          'Yes. Procedural Sound Kits synthesize real 44.1 kHz WAV audio locked to your layer delays and mux directly into MP4/WebM exports.',
      },
      {
        question: 'How many credits does 1-Click Launch Drop cost?',
        answer:
          'Zero credits. Generating the 6-piece Launch Drop, procedural SFX kits, and browser MP4/ZIP exports is 100% free.',
      },
    ],
    relatedSlugs: ['static-ad-batch-generator', '360-turntable-mockup-video', '450gsm-hoodie-mockup'],
  },

  'mcp-design-server': {
    slug: 'mcp-design-server',
    category: 'tool',
    title: 'Kreathief Remote MCP Server for Claude & ChatGPT',
    metaTitle: 'Kreathief MCP Server — Connect Claude, ChatGPT & AI Agents to Graphic Design | Kreathief',
    metaDescription:
      'Connect Claude Code, Claude Desktop, ChatGPT, Cursor, n8n, and 6-bot AI marketing teams to Kreathief live remote MCP server (/api/mcp) with 30 tools for 12-angle static ad batches, 300 3D mascots, and editable posters.',
    badge: 'MCP Spec 2025-03-26 · 30 Tools',
    headline: 'Plug Kreathief into Claude & ChatGPT as Bot #5: Your Creative Designer.',
    subheadline:
      'One command connects any AI agent to 30 live design tools — generate 12 editable Meta ads, 450GSM mockup packs, carousels, and auto-fixed layouts that open live in your browser.',
    heroCta: 'Open MCP Setup Guide',
    editorToolParam: 'assistant',
    demoType: 'vector',
    benefits: [
      {
        title: '30 Live Tools Over Streamable HTTP',
        description:
          'Includes generate_static_ad_batch, generate_headline_variants, media_designer_generate_poster, critique_design, auto_fix_layout, and open_in_studio.',
        iconName: 'Wand',
      },
      {
        title: 'Built for 6-Bot AI Marketing Teams',
        description:
          'Bridges Bot #4 (Copywriter) and Bot #6 (Postiz, Mixpost, Buffer) with real layered creatives and RFC-4180 Meta Ads CSV.',
        iconName: 'Grid',
      },
      {
        title: '10-Second Hosted Setup or Docker Self-Host',
        description:
          'Connect directly to https://www.kreathief.com/api/mcp with zero local setup, or deploy Dockerfile.mcp in your own cloud.',
        iconName: 'Zap',
      },
      {
        title: 'Deterministic Layout & Contrast QA',
        description:
          'Agents automatically audit their own work for text collisions and contrast ratios before returning an editable browser link.',
        iconName: 'Shield',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Run the 1-line Claude Code or ChatGPT install',
        description: 'Register https://www.kreathief.com/api/mcp via claude mcp add or ChatGPT Connectors.',
      },
      {
        step: '02',
        title: 'Invoke any of the 16 slash skills',
        description: 'Run /static-ad-batch, /launch-drop, /headline-multiplier, or /streetwear-drop.',
      },
      {
        step: '03',
        title: 'Click open_in_studio to polish & export',
        description: 'Every generated asset opens as real editable layers in Kreathief Studio.',
      },
    ],
    overview: [
      'AI marketing agents fail when they hand off flattened, uneditable images with broken typography. Kreathief MCP exposes a full deterministic layout engine, 300 3D mascots, and 12-angle Static Ad Batch toolset over standard JSON-RPC 2.0 Streamable HTTP.',
    ],
    faqs: [
      {
        question: 'What is the live Kreathief MCP endpoint URL?',
        answer:
          'The hosted Streamable HTTP endpoint is https://www.kreathief.com/api/mcp, with interactive setup tabs at https://www.kreathief.com/mcp.',
      },
      {
        question: 'Can I self-host the Kreathief MCP server?',
        answer:
          'Yes. The repository includes Dockerfile.mcp and mcp/deploy-config.json for 30-second deployment on Docker, Railway, Fly.io, or Render.',
      },
    ],
    relatedSlugs: ['static-ad-batch-generator', 'launch-video-maker', 'free-3d-mascots'],
  },

  'coreldraw-alternative': {
    slug: 'coreldraw-alternative',
    category: 'tool',
    title: 'Free Online CorelDRAW Alternative for Mac, Windows & Print Shops',
    metaTitle: 'CorelDRAW Alternative Online & Mac — Vector Booleans & CMYK PDF | Kreathief',
    metaDescription:
      'Browser-native CorelDRAW alternative for Mac, Windows, and print shops. Pen tool, vector Booleans, layered PSD, SVG, and 300 DPI CMYK PDF with bleed & crop marks.',
    badge: 'Browser Print & Vector Studio',
    headline: 'A browser-native CorelDRAW alternative built for real print shops.',
    subheadline:
      'Skip expensive Windows-only updates and cracked installers. Run Pen Tool vectors, Boolean shapes, layered PSD handoffs, and press-ready 300 DPI FOGRA39 CMYK PDFs with bleed and crop marks on Mac, Windows, or Chromebook.',
    heroCta: 'Open Vector & Print Studio',
    editorToolParam: 'draw',
    demoType: 'vector',
    benefits: [
      {
        title: 'Runs on Mac, Windows & Chromebook (Zero Install)',
        description:
          'Open your print and vector workspace in Chrome or Safari in seconds — no heavy desktop suite, license dongles, or painful update fees.',
        iconName: 'Zap',
      },
      {
        title: 'Pen Tool & Multi-Shape Vector Booleans',
        description:
          'Build logos, sign layouts, and emblems with Bezier paths plus Union, Subtract, Intersect, and Exclude operations across geometric shapes and paths.',
        iconName: 'PenTool',
      },
      {
        title: 'True 300 DPI FOGRA39 CMYK PDF With Bleed & Crop Marks',
        description:
          'Export commercial press-ready PDFs with 3mm bleed, trim boxes, registration crop marks, CMYK soft-proofing, and automatic 300 DPI preflight checks.',
        iconName: 'Printer',
      },
      {
        title: 'Free SVG, Layered PSD & Local Paystack NGN / Stripe Billing',
        description:
          'Export editable SVG and non-flattened multi-layer PSD files free, with flexible Paystack Naira and global Stripe plans instead of a $549 license wall.',
        iconName: 'Layers',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Open Kreathief on Mac, Windows, or Chromebook',
        description:
          'Launch a print poster, flyer, business card, or roll-up banner preset in your browser — or import existing SVG, PDF, or PSD artwork.',
      },
      {
        step: '02',
        title: 'Design with Vectors, Booleans & Editable AI Layers',
        description:
          'Combine Pen Tool paths, multi-shape Booleans, exact typography, and optional AI layout assistance while keeping every element clickable and editable.',
      },
      {
        step: '03',
        title: 'Run Preflight & Export 300 DPI CMYK PDF or SVG',
        description:
          'Enable CMYK Soft Proof, verify resolution and trim margins, and download press-ready PDF with bleed and crop marks, SVG, or layered PSD.',
      },
    ],
    overview: [
      'Print shops, sign makers, and independent designers across Nigeria, Africa, India, Indonesia, and Europe have relied on CorelDRAW for decades because basic social tools like Canva lack real vector Booleans, Pen Tool control, native layered PSDs, and press-ready CMYK PDF bleed handling. Yet CorelDRAW locks teams into expensive annual updates, awkward Mac support, and desktop-only files.',
      'Kreathief delivers the exact print and vector production tools print shops use daily — Pen Tool Bezier editing, Union/Subtract/Intersect/Exclude Booleans, 300 DPI FOGRA39 CMYK PDFs with bleed and crop marks, live SVG text, and non-flattened PSD exports — directly in the browser alongside 12-angle static ad batches and 450GSM apparel mockups.',
      'Honest migration note: legacy binary .cdr files are proprietary to CorelDRAW. To move an old .cdr archive into Kreathief cleanly, export it once as .svg or .pdf from CorelDRAW and import it directly into Kreathief as editable layers.',
    ],
    faqs: [
      {
        question: 'Does Kreathief work as a CorelDRAW alternative on MacBook?',
        answer:
          'Yes. Kreathief runs natively in Chrome, Safari, Arc, and Edge on Apple Silicon and Intel MacBooks, Windows PCs, and Chromebooks with zero installation.',
      },
      {
        question: 'Can I export 300 DPI CMYK PDF files with bleed and crop marks for commercial printing?',
        answer:
          'Yes. Kreathief includes CMYK soft-proofing, 300 DPI print preflight checks, trim boxes, and FOGRA39 CMYK PDF export with configurable bleed and crop marks.',
      },
      {
        question: 'Can Kreathief open legacy .cdr files directly?',
        answer:
          'Binary .cdr files are proprietary to CorelDRAW. Save legacy .cdr files once as .svg or .pdf and import them straight into Kreathief to keep editing and exporting without lock-in.',
      },
      {
        question: 'Does Kreathief support vector Boolean operations like Weld, Trim, and Intersect?',
        answer:
          'Yes. Select any two or more geometric shapes or vector paths in Kreathief to run Union (Weld), Subtract (Trim), Intersect, and Exclude directly from the top toolbar and export clean SVG paths.',
      },
    ],
    relatedSlugs: ['cmyk-print-pdf', 'psd-editor-online', 'church-flyer-maker'],
  },
};
