import { MINI_TOOL_SEO_PAGES } from './miniToolSeoPages';

export interface FeatureFAQ {
  question: string;
  answer: string;
}

export interface FeatureStep {
  step: string;
  title: string;
  description: string;
}

export interface FeatureBenefit {
  title: string;
  description: string;
  iconName: string;
}

export interface FeaturePageData {
  slug: string;
  segmentAlias?: string;
  category?: 'tool' | 'segment';
  title: string;
  metaTitle: string;
  metaDescription: string;
  badge: string;
  headline: string;
  subheadline: string;
  heroCta: string;
  editorToolParam?: string;
  demoType: 'eraser' | 'bg_remove' | 'mockup' | 'vector' | 'resize' | 'styles';
  beforeImage?: string;
  afterImage?: string;
  benefits: FeatureBenefit[];
  steps: FeatureStep[];
  faqs: FeatureFAQ[];
  relatedSlugs: string[];
  /** Long-form, plain-text overview paragraphs (rendered on the page and in the static HTML). */
  overview?: string[];
}

export const FEATURES_DATA: Record<string, FeaturePageData> = {
  'magic-eraser': {
    slug: 'magic-eraser',
    title: 'AI Magic Object Eraser',
    metaTitle: 'Free AI Magic Object Eraser Online — Remove People & Blemishes | Kreathief',
    metaDescription:
      'Erase unwanted objects, people, watermarks and blemishes from photos in seconds with the free, browser-based Kreathief AI Magic Eraser. Non-destructive.',
    badge: 'AI Generative Inpainting',
    headline: 'Erase unwanted objects from photos like magic.',
    subheadline:
      'Brush over people, watermarks, text, or background clutter. Our generative AI reconstructs textures, lighting, and patterns seamlessly.',
    heroCta: 'Start Erasing Free',
    editorToolParam: 'magic_eraser',
    demoType: 'eraser',
    beforeImage: '/images/downloads/travel_photo_crowd.jpg',
    afterImage: '/images/downloads/travel_photo_clean.jpg',
    benefits: [
      {
        title: 'Pixel-Perfect Texture Fill',
        description:
          'Replaces erased areas with context-aware textures, lighting gradients, and shadows so the photo looks unedited.',
        iconName: 'Wand',
      },
      {
        title: 'Non-Destructive Workflow',
        description:
          'Every erase patch is preserved as an editable layer on the canvas. Revert or readjust anytime with Ctrl+Z.',
        iconName: 'Undo',
      },
      {
        title: 'On-Device Privacy Mode',
        description:
          'Runs via local WebAssembly LaMa models or ultra-fast cloud inpainting without selling or training on your photos.',
        iconName: 'Shield',
      },
      {
        title: 'Full Resolution 4K Export',
        description: 'Download crisp, high-definition PNGs and JPEGs without downsampling or artificial watermarks.',
        iconName: 'Download',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Upload or drop your photo',
        description: 'Drag and drop any JPEG, PNG, or WebP image directly onto the interactive canvas.',
      },
      {
        step: '02',
        title: 'Brush over what to remove',
        description: 'Use the Magic Eraser brush to paint a quick mask over any unwanted person, object, or text.',
      },
      {
        step: '03',
        title: 'Click Erase and download',
        description:
          'Watch the object disappear in seconds. Export your clean photo or continue designing in Kreathief.',
      },
    ],
    faqs: [
      {
        question: 'Is the Kreathief Magic Eraser free to use?',
        answer:
          'Yes! Kreathief includes free credits to erase objects, remove blemishes, and clean up photos directly in your web browser with no credit card required.',
      },
      {
        question: 'How does AI object removal work?',
        answer:
          'Our tool uses deep-learning generative fill (LaMa and SDXL inpainting) to analyze surrounding pixels and predict what was behind the removed object, matching lighting and textures seamlessly.',
      },
      {
        question: 'Can I remove text, logos, and watermarks?',
        answer:
          'Yes, simply brush over any text, watermark, timestamp, or sticker. The algorithm fills the background without blurring.',
      },
      {
        question: 'Will my image quality be reduced?',
        answer:
          'No. Kreathief preserves the original dimensions and dpi of your photo, exporting in crystal clear high definition.',
      },
    ],
    relatedSlugs: ['background-remover', 'vectorizer', 'mockup-generator'],
  },

  'background-remover': {
    slug: 'background-remover',
    title: 'AI Background Remover',
    metaTitle: 'Free AI Background Remover — Instant Transparent PNG Cutouts | Kreathief',
    metaDescription:
      'Remove backgrounds from photos instantly with AI. Create transparent PNG cutouts for eCommerce, portraits, and marketing with sub-pixel hair and edge accuracy.',
    badge: '1-Click Edge Isolation',
    headline: 'Instant transparent backgrounds with sub-pixel edge precision.',
    subheadline:
      'Cut out subjects, products, portraits, and cars in 1 click. Zero manual lasso work, perfect edge feathering, and instant PNG export.',
    heroCta: 'Remove Background Now',
    editorToolParam: 'rmbg',
    demoType: 'bg_remove',
    benefits: [
      {
        title: 'Sub-Pixel Hair & Fur Detailing',
        description:
          'Detects intricate flyaway hairs, transparent glass, and fine textures without jagged halo artifacts.',
        iconName: 'Sparkles',
      },
      {
        title: 'eCommerce Ready',
        description:
          'Easily swap transparent backgrounds for Amazon white, studio lighting, or vibrant brand gradients.',
        iconName: 'Layers',
      },
      {
        title: 'Batch Background Removal',
        description:
          'Select multiple product shots and isolate their backgrounds simultaneously to build catalog assets faster.',
        iconName: 'Zap',
      },
      {
        title: 'Vector Path Mask Export',
        description: 'Export as transparent PNG or save the cutout contour as an editable SVG clipping path.',
        iconName: 'Crop',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Drop your image',
        description: 'Upload any product photo, portrait, or graphics asset.',
      },
      {
        step: '02',
        title: 'Click Remove Background',
        description:
          'Our neural network isolates your foreground subject with sub-pixel hair accuracy in under 2 seconds.',
      },
      {
        step: '03',
        title: 'Replace background or export',
        description: 'Download your transparent PNG or drop your cutout directly into our 3D mockup generator.',
      },
    ],
    faqs: [
      {
        question: 'Does the background remover work on complex hair and fur?',
        answer:
          'Yes, our matting model is trained specifically on complex edge boundaries including human hair, animal fur, transparent jewelry, and fine fabrics.',
      },
      {
        question: 'Can I replace the background with a custom color or gradient?',
        answer:
          'Absolutely. Once isolated, you can choose solid studio white, colorful brand gradients, or place the subject into a scenic 3D backdrop.',
      },
      {
        question: 'What file formats can I download?',
        answer: 'You can download transparent PNGs, WebP files, layered SVGs, or keep editing on the Kreathief canvas.',
      },
    ],
    relatedSlugs: ['magic-eraser', 'mockup-generator', 'smart-resize'],
  },

  'mockup-generator': {
    slug: 'mockup-generator',
    title: '3D Mockup Generator',
    metaTitle: 'Free 3D Mockup Generator — Apparel, T-Shirts & Devices | Kreathief',
    metaDescription:
      'Generate hyper-realistic 3D apparel and product mockups. Displacement mapping and perspective warping wrap your artwork across real fabric wrinkles and curves.',
    badge: 'Displacement Mapping Engine',
    headline: 'Hyper-realistic 3D product mockups with natural fabric physics.',
    subheadline:
      'Wrap your artwork onto t-shirts, hoodies, mugs, packaging, and digital devices with realistic wrinkles, lighting highlights, and depth maps.',
    heroCta: 'Create Free Mockup',
    editorToolParam: 'mockup',
    demoType: 'mockup',
    benefits: [
      {
        title: 'Real Fabric Luma Displacement',
        description:
          'Artwork bends realistically along cloth creases, seams, and folds instead of looking like a flat sticker.',
        iconName: 'Cube',
      },
      {
        title: '4-Corner Perspective Warp',
        description:
          'Interactive homography matrix handles angles, tilts, and perspective depth with GPU acceleration.',
        iconName: 'Maximize',
      },
      {
        title: 'Extensive Studio Scene Library',
        description: 'Choose from streetwear models, lifestyle desk setups, billboards, and clean studio packaging.',
        iconName: 'Grid',
      },
      {
        title: 'Print-on-Demand (POD) Ready',
        description: 'Export commercial high-res renders ready for Shopify, Etsy, Amazon, and social media campaigns.',
        iconName: 'Download',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Select a mockup scene',
        description: 'Pick from over 100+ streetwear, apparel, packaging, and digital device templates.',
      },
      {
        step: '02',
        title: 'Apply your design',
        description:
          'Upload your vector logo or illustration. The displacement engine automatically maps it across folds and shadows.',
      },
      {
        step: '03',
        title: 'Fine-tune & export',
        description: 'Adjust fabric color, lighting blend mode, and displacement intensity, then download in high-res.',
      },
    ],
    faqs: [
      {
        question: 'How is Kreathief different from standard mockup tools?',
        answer:
          'Most online mockup tools paste a flat PNG on top of a photo. Kreathief calculates lighting shadows and displacement maps from the fabric texture, so your artwork wrinkles and bends naturally.',
      },
      {
        question: 'Can I customize the color of the garment?',
        answer:
          'Yes! You can change t-shirt, hoodie, or background colors using exact HEX codes or palette recommendations.',
      },
      {
        question: 'Can I use mockups for commercial sales on Shopify and Etsy?',
        answer:
          'Yes, all mockups exported from Kreathief include a full commercial license for personal and business use.',
      },
    ],
    relatedSlugs: ['magic-eraser', 'vectorizer', 'smart-resize'],
  },

  vectorizer: {
    slug: 'vectorizer',
    title: 'AI Image to Vector & SVG Converter',
    metaTitle: 'Free AI Image to Vector & SVG Converter — Clean Anchor Points | Kreathief',
    metaDescription:
      'Convert raster PNG, JPG, and sketches into infinitely scalable SVG vector graphics. Clean bezier curves, optimized path counts, and full color support.',
    badge: 'Sub-Pixel Bezier Vectorization',
    headline: 'Turn raster images and sketches into crisp, scalable SVGs.',
    subheadline:
      'Convert pixelated logos, illustrations, and line art into clean vector paths. Infinite scalability, editable anchor points, and lightweight SVG exports.',
    heroCta: 'Convert to Vector Free',
    editorToolParam: 'vectorize',
    demoType: 'vector',
    benefits: [
      {
        title: 'Infinite Resolution Scalability',
        description: 'Scale your artwork from a 16px favicon up to a 50-foot billboard without losing sharpness.',
        iconName: 'Maximize',
      },
      {
        title: 'Clean Bezier Anchor Points',
        description:
          'Intelligent curve simplification avoids bloated path counts, giving you clean, easily editable vectors in Illustrator or Figma.',
        iconName: 'PenTool',
      },
      {
        title: 'Multi-Color Layer Separation',
        description: 'Automatically clusters color palettes into distinct, editable vector shape layers on the canvas.',
        iconName: 'Layers',
      },
      {
        title: 'Laser Cutting & Print Ready',
        description: 'Ideal for vinyl cutters, laser engravers, embroidery, screen printing, and responsive web icons.',
        iconName: 'CheckCircle',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Upload your bitmap artwork',
        description: 'Drop any low-res logo, icon, drawing, or pixelated graphic.',
      },
      {
        step: '02',
        title: 'Select vector fidelity',
        description:
          'Choose between High Fidelity (detailed color artwork) or Low Poly / Silhouette (monochrome logos).',
      },
      {
        step: '03',
        title: 'Edit paths and export SVG',
        description: 'Tweak anchor points directly on the canvas or download the production-ready SVG file.',
      },
    ],
    faqs: [
      {
        question: 'What is the difference between raster and vector graphics?',
        answer:
          'Raster graphics (JPEG, PNG) are made of fixed pixels that become blurry when enlarged. Vectors (SVG) are mathematical paths that scale infinitely to any size without quality loss.',
      },
      {
        question: 'Can I edit the vector paths after converting?',
        answer:
          'Yes! Kreathief includes a full vector pen tool and anchor point editor so you can adjust curves, colors, and nodes on the canvas.',
      },
      {
        question: 'Is there a limit on how many colors can be vectorized?',
        answer:
          'Our vectorizer supports full 16-color to 64-color palettes as well as high-contrast monochrome tracing.',
      },
    ],
    relatedSlugs: ['magic-eraser', 'mockup-generator', 'design-styles'],
  },

  'smart-resize': {
    slug: 'smart-resize',
    title: 'Smart Canvas Auto-Resize',
    metaTitle: '1-Click Social Media Smart Resize — Multi-Format Campaigns | Kreathief',
    metaDescription:
      'Resize one design into Instagram, TikTok, YouTube and LinkedIn formats automatically. Layer constraints prevent warped images and squashed text.',
    badge: 'Responsive Layout Engine',
    headline: '1 design adapted to every social media format in 1 click.',
    subheadline:
      'Never recreate banner sizes manually again. Our layout engine auto-balances text hierarchy, scales imagery, and rearranges layouts for 16:9, 1:1, and 9:16.',
    heroCta: 'Try Smart Resize',
    editorToolParam: 'resize',
    demoType: 'resize',
    benefits: [
      {
        title: 'Constraint-Aware Auto Layout',
        description: 'Maintains padding, visual hierarchy, and aspect ratios across drastic aspect ratio shifts.',
        iconName: 'Layers',
      },
      {
        title: 'Multi-Artboard Matrix View',
        description: 'View all resized variations simultaneously side-by-side on an infinite canvas.',
        iconName: 'Grid',
      },
      {
        title: 'Preset Platform Sizes',
        description:
          'Instant presets for Instagram Posts/Reels, YouTube Thumbnails, TikTok, Twitter/X banners, and print sizes.',
        iconName: 'Sparkles',
      },
      {
        title: 'Batch Export in Seconds',
        description: 'Export all formats in one zip file with standardized file naming ready for scheduling.',
        iconName: 'Download',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Design your primary artboard',
        description: 'Create your visual in any starting dimension (e.g. 1080x1080 Instagram post).',
      },
      {
        step: '02',
        title: 'Select target platforms',
        description: 'Check off Story (9:16), Banner (16:9), and Reel covers with a single click.',
      },
      {
        step: '03',
        title: 'Watch the matrix auto-balance',
        description:
          'Kreathief instantly generates and refines all target artboards with balanced typography and focal points.',
      },
    ],
    faqs: [
      {
        question: 'Will my text get squashed or stretched during resize?',
        answer:
          'No. Kreathief uses intelligent layer pinning and proportional font scaling rather than naive CSS stretching.',
      },
      {
        question: 'Can I edit individual resized artboards separately?',
        answer: 'Yes, each resized variation is an independent, fully editable artboard on your infinite canvas.',
      },
      {
        question: 'Which social media presets are included?',
        answer:
          'Instagram Square/Portrait/Stories, YouTube Thumbnails & Banners, TikTok 9:16, Twitter/X Header, Facebook Feed, LinkedIn Post, and A4/Letter print formats.',
      },
    ],
    relatedSlugs: ['mockup-generator', 'background-remover', 'design-styles'],
  },

  'design-styles': {
    slug: 'design-styles',
    title: 'Aesthetic Design Style Presets',
    metaTitle: '60+ Aesthetic Graphic Design Styles & Presets — Memphis to Bauhaus | Kreathief',
    metaDescription:
      'Explore 60+ curated aesthetic design movements: Memphis, Cyberpunk, Bauhaus, Art Nouveau, Synthwave, Y2K, and Swiss International with 1-click style transfer.',
    badge: 'Art Direction Intelligence',
    headline: 'Explore 60+ iconic graphic design styles and movements.',
    subheadline:
      'Apply curated art direction, typography pairings, color palettes, and texture overlays from historical and modern design eras with 1 click.',
    heroCta: 'Explore Design Styles',
    editorToolParam: 'styles',
    demoType: 'styles',
    benefits: [
      {
        title: 'Historical & Modern Movements',
        description: 'From 1920s Bauhaus and Art Deco to 1980s Memphis, 90s Grunge, and 2020s Bento Grids.',
        iconName: 'Sparkles',
      },
      {
        title: 'Complete Style Kits',
        description:
          'Each preset applies authentic typography hierarchies, color swatches, paper grain textures, and decorative accents.',
        iconName: 'Palette',
      },
      {
        title: '1-Click Style Transfer',
        description: 'Transform an existing plain flyer into any style without redesigning elements from scratch.',
        iconName: 'Wand',
      },
      {
        title: 'Curated Font Pairings',
        description: 'Includes over 120+ pre-licensed open-source and studio display fonts matched to each era.',
        iconName: 'Type',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Browse the style library',
        description: 'Filter styles by mood, era, or aesthetic (Minimalist, Retro, Futuristic, Editorial).',
      },
      {
        step: '02',
        title: 'Preview live on your artwork',
        description: 'Hover to see fonts, color harmonies, and textures applied dynamically to your canvas.',
      },
      {
        step: '03',
        title: 'Customize and make it your own',
        description: 'Tweak contrast, swap colors from the brand palette, and export ready-to-publish art.',
      },
    ],
    faqs: [
      {
        question: 'What styles are included?',
        answer:
          'Over 60 movements including Bauhaus, Memphis, Cyberpunk, Art Nouveau, Neoclassical, Y2K, Brutalism, Swiss International, Flat Design, Synthwave, and Japanese Minimalist.',
      },
      {
        question: 'Can I apply a style to an existing project?',
        answer:
          'Yes! The Style Transfer Engine can restyle your existing artboards, adapting colors, typography, and background textures in one click.',
      },
      {
        question: 'Are the fonts and graphics safe for commercial use?',
        answer:
          'Yes, all style assets, textures, and fonts bundled in Kreathief are cleared for commercial and personal design projects.',
      },
    ],
    relatedSlugs: ['magic-eraser', 'vectorizer', 'mockup-generator'],
  },
  'image-upscaler': {
    slug: 'image-upscaler',
    title: 'AI Image Upscaler',
    metaTitle: 'Free AI Image Upscaler — Enhance Resolution to 4K & 8K | Kreathief',
    metaDescription:
      'Upscale images 2x, 4x or 8x without quality loss. AI super-resolution sharpens detail, removes compression artifacts and restores natural textures.',
    badge: 'AI Super-Resolution',
    headline: 'Upscale and enhance image quality up to 8K resolution.',
    subheadline:
      'Transform blurry, low-resolution photos and logos into ultra-crisp, print-ready visual assets using state-of-the-art Real-ESRGAN and neural enhancement.',
    heroCta: 'Upscale Image Free',
    editorToolParam: 'upscale',
    demoType: 'eraser',
    benefits: [
      {
        title: '2x, 4x, and 8x Resolution Boost',
        description:
          'Increase pixel dimensions up to 800% while hallucinating genuine sub-pixel textures and crisp micro-details.',
        iconName: 'Maximize',
      },
      {
        title: 'JPEG & Compression Denoising',
        description: 'Cleans blocky compression noise and color banding from web-scraped images and social thumbnails.',
        iconName: 'Sparkles',
      },
      {
        title: 'Facial & Texture Reconstruction',
        description: 'Specialized face-enhancement networks restore eyes, hair, and clothing fabrics naturally.',
        iconName: 'User',
      },
      {
        title: 'Batch & Vector-Safe',
        description:
          'Combine with Kreathief vectorizer for logos or download pristine 4K PNGs for professional billboards.',
        iconName: 'Download',
      },
    ],
    steps: [
      { step: '01', title: 'Upload low-res photo', description: 'Drop your pixelated, low-DPI image onto the canvas.' },
      { step: '02', title: 'Choose upscale factor', description: 'Select 2x, 4x, or 8x super-resolution enhancement.' },
      {
        step: '03',
        title: 'Export in ultra HD',
        description: 'Download pristine high-definition PNGs or continue editing on canvas.',
      },
    ],
    faqs: [
      {
        question: 'Is the image upscaler free?',
        answer: 'Yes! Kreathief includes free credits to upscale and enhance images with no software installation.',
      },
      {
        question: 'Does upscaling cause blurriness?',
        answer:
          'No. Unlike traditional bicubic interpolation, our deep learning models reconstruct actual textures, sharpness, and clean edges.',
      },
      {
        question: 'What file formats are supported?',
        answer: 'JPG, PNG, WebP, and TIFF files up to 25MB can be upscaled.',
      },
    ],
    relatedSlugs: ['background-remover', 'magic-eraser', 'ai-photo-editor'],
  },
  'ai-image-generator': {
    slug: 'ai-image-generator',
    title: 'AI Image Generator',
    metaTitle: 'AI Image Generator — Text to Image & Editable Artboards | Kreathief',
    metaDescription:
      'Generate photorealistic images, 3D renders and fully editable multi-layer designs from text prompts, with the right AI model picked for each layer.',
    badge: 'Multi-Model Generative AI',
    headline: 'Turn any prompt into breathtaking imagery & editable designs.',
    subheadline:
      'Type your creative vision to generate photorealistic assets, concept art, vector graphics, or complete layered design layouts in seconds.',
    heroCta: 'Generate Image Free',
    editorToolParam: 'ai_generate',
    demoType: 'styles',
    benefits: [
      {
        title: 'Text to Editable Layers',
        description:
          'Unlike other AI tools that give flat JPEGs, Kreathief can generate editable typography, shapes, and backgrounds.',
        iconName: 'Layers',
      },
      {
        title: 'Cinematic, 3D & Vector Archetypes',
        description:
          'Choose from curated styles: cinematic photography, Octane 3D render, minimalist vector, or editorial fashion.',
        iconName: 'Palette',
      },
      {
        title: 'Style Reference Conditioning',
        description: 'Upload an existing brand visual to guide colors, lighting, and mood across new generations.',
        iconName: 'Wand',
      },
      {
        title: 'Anti-AI-Slop Curation',
        description:
          'Trained to eliminate tacky AI aesthetics, plastic skin, and generic purple gradients in favor of editorial realism.',
        iconName: 'Shield',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Enter your prompt',
        description: 'Describe what you want to create or pick an inspirational template.',
      },
      {
        step: '02',
        title: 'Choose style & aspect ratio',
        description: 'Select 1:1, 16:9, 9:16, or 4:5 with your preferred artistic archetype.',
      },
      {
        step: '03',
        title: 'Customize on canvas',
        description: 'Edit text, rearrange layers, and export for marketing campaigns.',
      },
    ],
    faqs: [
      {
        question: 'Which AI models power the generator?',
        answer:
          'Kreathief integrates industry-leading models including Flux Schnell/Dev, Fal AI, Stable Diffusion XL, and Recraft V3.',
      },
      {
        question: 'Can I edit the generated designs?',
        answer: 'Yes! When using Layer-Aware generation, text and graphic elements remain 100% editable on the canvas.',
      },
      {
        question: 'Can I use generated images commercially?',
        answer: 'Yes, all images generated with your paid or free credits come with full commercial rights.',
      },
    ],
    relatedSlugs: ['image-upscaler', 'product-staging', 'change-background'],
  },
  'ai-expand-image': {
    slug: 'ai-expand-image',
    title: 'AI Expand Image (Outpainting)',
    metaTitle: 'AI Image Expander Online — Outpaint & Extend Canvas | Kreathief',
    metaDescription:
      'Extend images beyond their borders with AI outpainting. Turn horizontal photos into 9:16 reels, enlarge backgrounds and fill empty canvas margins.',
    badge: 'Generative Canvas Outpainting',
    headline: 'Extend any photo beyond its original borders.',
    subheadline:
      'Uncrop tight headshots, turn landscape photos into vertical reels, or expand backgrounds seamlessly with context-aware generative fill.',
    heroCta: 'Expand Image Free',
    editorToolParam: 'magic_expand',
    demoType: 'resize',
    benefits: [
      {
        title: 'Aspect Ratio Transformation',
        description:
          'Turn a 16:9 widescreen photo into a 9:16 TikTok video background without cropping out your subject.',
        iconName: 'Maximize',
      },
      {
        title: 'Context-Aware Horizon Fill',
        description:
          'Continuously extends skies, beaches, office walls, and landscapes matching focal lighting and perspective.',
        iconName: 'Image',
      },
      {
        title: 'Zero Edge Seams',
        description: 'Blends surrounding pixels so the expanded canvas appears original and untouched.',
        iconName: 'Sparkles',
      },
      {
        title: 'One-Click Canvas Adapt',
        description: 'Drag canvas bounding handles outwards and let the AI fill the extra space automatically.',
        iconName: 'Wand',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Place photo on canvas',
        description: 'Add your image and resize the artboard to your target dimensions.',
      },
      {
        step: '02',
        title: 'Click Magic Expand',
        description: 'Trigger AI outpainting to analyze the scene and generate extended surroundings.',
      },
      {
        step: '03',
        title: 'Download expanded visual',
        description: 'Save your newly uncropped visual asset in full resolution.',
      },
    ],
    faqs: [
      {
        question: 'What is AI Image Expansion?',
        answer:
          'AI Expansion (also known as outpainting) uses generative diffusion to imagine and draw what exists outside the original crop of a photo.',
      },
      {
        question: 'Can I expand only one side of an image?',
        answer: 'Yes, you can extend top, bottom, left, or right independently to fit any ad format.',
      },
      {
        question: 'Does it work on phone photos?',
        answer: 'Yes, works on any smartphone portrait, product shot, or landscape photo.',
      },
    ],
    relatedSlugs: ['magic-eraser', 'smart-resize', 'change-background'],
  },
  'image-to-video': {
    slug: 'image-to-video',
    title: 'Image to Video Generator',
    metaTitle: 'AI Image to Video Generator — Animate Still Photos & Graphics | Kreathief',
    metaDescription:
      'Convert still designs, photos, and posters into cinematic videos with AI. Add intelligent camera zoom, parallax depth, kinetic text, and export in 60fps MP4.',
    badge: 'AI Motion Director',
    headline: 'Bring still designs and photos to life with AI video motion.',
    subheadline:
      'Transform static flyers, posters, and product photos into captivating social video ads with 3D parallax, kinetic typography, and smooth camera moves.',
    heroCta: 'Animate Photos Free',
    editorToolParam: 'motion',
    demoType: 'styles',
    benefits: [
      {
        title: 'Cinematic Camera Moves',
        description: 'Add slow zooms, sweeping pans, 3D orbits, and focus pulls to any still visual.',
        iconName: 'Play',
      },
      {
        title: 'Kinetic Layer Animation',
        description: 'Animate headline copy, floating badges, and background glow independently.',
        iconName: 'Zap',
      },
      {
        title: '60fps High-Definition Export',
        description: 'Render smooth MP4 and WebM videos optimized for Instagram Reels, YouTube Shorts, and TikTok.',
        iconName: 'Download',
      },
      {
        title: 'No Video Timeline Complexity',
        description: 'Apply motion director presets with 1 click without mastering complicated video keyframe editors.',
        iconName: 'Sparkles',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Open design or photo',
        description: 'Create an artboard or upload any still image on the canvas.',
      },
      {
        step: '02',
        title: 'Select motion style',
        description: 'Choose from cinematic zoom, pulse, parallax drift, or kinetic pop.',
      },
      { step: '03', title: 'Export video in seconds', description: 'Download your ready-to-post MP4 video.' },
    ],
    faqs: [
      {
        question: 'How long does video generation take?',
        answer: 'Standard animations render in 3–8 seconds directly in your web browser.',
      },
      {
        question: 'What formats can I download?',
        answer: 'Export in MP4 (H.264) or lightweight WebM format at 30fps or 60fps.',
      },
      {
        question: 'Can I animate text over a video?',
        answer: 'Yes, all text layers can be animated with stagger, fade, slide, and kinetic typography.',
      },
    ],
    relatedSlugs: ['ai-image-generator', 'product-staging', 'mockup-generator'],
  },
  'change-background': {
    slug: 'change-background',
    title: 'AI Background Changer',
    metaTitle: 'Change Image Background Online with AI — Free Background Replacer | Kreathief',
    metaDescription:
      'Replace image backgrounds with AI in one click. Isolate subjects cleanly and generate photorealistic studio backdrops, lifestyle scenes, or transparent PNGs.',
    badge: 'Background Synthesis',
    headline: 'Change photo backgrounds into stunning AI scenes.',
    subheadline:
      'Extract your subject and transport them anywhere: a sleek Parisian cafe, high-end studio pedestal, sunset rooftop, or corporate boardroom.',
    heroCta: 'Change Background Free',
    editorToolParam: 'bg_remover',
    demoType: 'bg_remove',
    benefits: [
      {
        title: 'Hair & Edge Precision',
        description: 'Clean extraction preserving wisps of hair, fur, transparent glass, and fine jewelry.',
        iconName: 'Scissors',
      },
      {
        title: 'Text-Prompted Backdrops',
        description: 'Describe any environment in plain English and watch AI generate lighting-matched surroundings.',
        iconName: 'Wand',
      },
      {
        title: 'Studio Lighting Harmonization',
        description: 'Adjusts ambient color tones and drop shadows on the subject so they integrate realistically.',
        iconName: 'Sun',
      },
      {
        title: 'E-Commerce White & Gradient Modes',
        description: 'Quickly switch to pure #ffffff white for Amazon/Shopify or branded pastel gradients.',
        iconName: 'Box',
      },
    ],
    steps: [
      { step: '01', title: 'Upload image', description: 'Drop your portrait, product photo, or pet picture.' },
      {
        step: '02',
        title: 'Choose new background',
        description: 'Describe a scene with AI or pick a studio color preset.',
      },
      {
        step: '03',
        title: 'Save your photo',
        description: 'Export the finished composite in crisp full-resolution PNG.',
      },
    ],
    faqs: [
      {
        question: 'Does it leave rough halo outlines?',
        answer:
          'No, our dual-pass feathering and alpha-matte smoothing ensures clean edges without green-screen artifacts.',
      },
      {
        question: 'Can I add realistic contact shadows?',
        answer: 'Yes, Kreathief includes automatic contact shadows and ambient occlusion beneath subjects.',
      },
      {
        question: 'Is background changing free?',
        answer: 'Yes, background removal and studio backdrop replacements are available with free credits.',
      },
    ],
    relatedSlugs: ['background-remover', 'product-staging', 'magic-eraser'],
  },
  'remove-object-from-photo': {
    slug: 'remove-object-from-photo',
    title: 'Remove Objects from Photo',
    metaTitle: 'Remove Objects from Photo Online — Free AI Clean Up Tool | Kreathief',
    metaDescription:
      'Easily remove unwanted objects, power lines, clutter, and text from photos with AI. Non-destructive, instant, and runs directly in your browser.',
    badge: 'AI Photo Cleanup',
    headline: 'Remove objects, clutter, and tourists from photos.',
    subheadline:
      'Brush over unwanted items in your pictures. Deep learning generative inpainting reconstructs what was behind them with pixel perfection.',
    heroCta: 'Remove Objects Free',
    editorToolParam: 'magic_eraser',
    demoType: 'eraser',
    benefits: [
      {
        title: 'Zero Ghosting or Artifacts',
        description: 'Fills the gap with context-aware textures matching natural lighting and grain.',
        iconName: 'Wand',
      },
      {
        title: 'Watermark & Text Erasing',
        description: 'Quickly clean timestamps, camera logos, and unwanted watermarks from personal photos.',
        iconName: 'Shield',
      },
      {
        title: 'Private & Secure',
        description: 'Client-side WebAssembly models ensure your private photos stay on your machine.',
        iconName: 'Lock',
      },
      {
        title: 'Unlimited Re-Dos',
        description: 'Non-destructive canvas layers let you erase multiple elements and undo anytime.',
        iconName: 'Undo',
      },
    ],
    steps: [
      { step: '01', title: 'Select photo', description: 'Upload any image you want to clean up.' },
      { step: '02', title: 'Brush over object', description: 'Cover the unwanted item with a single stroke.' },
      {
        step: '03',
        title: 'Click Erase',
        description: 'Watch the object vanish with seamless texture reconstruction.',
      },
    ],
    faqs: [
      {
        question: 'Can I remove photobombers and tourists?',
        answer: 'Yes, brush over crowds or passersby to produce a clean, solitary portrait.',
      },
      {
        question: 'How is this different from clone stamp?',
        answer:
          'Clone stamp requires manual copying; our AI generates completely new context-aware pixels automatically.',
      },
      {
        question: 'Does it lower photo quality?',
        answer: 'No, only the masked area is touched, preserving 100% of the original photo resolution.',
      },
    ],
    relatedSlugs: ['magic-eraser', 'change-background', 'ai-photo-editor'],
  },
  'product-staging': {
    slug: 'product-staging',
    title: 'AI Product Staging',
    metaTitle: 'AI Product Staging Online — Realistic Lifestyle Scenes | Kreathief',
    metaDescription:
      'Stage your products in photorealistic lifestyle scenes with AI. Eliminate expensive studio photoshoots and produce high-converting e-commerce mockups.',
    badge: 'E-Commerce AI Staging',
    headline: 'Stage products in realistic lifestyle scenes without a studio.',
    subheadline:
      'Place your cosmetics, apparel, electronics, or beverages into sun-drenched marble counters, cozy living rooms, or sleek modern pedestals.',
    heroCta: 'Stage Products Free',
    editorToolParam: 'mockup',
    demoType: 'mockup',
    benefits: [
      {
        title: 'Eliminate Expensive Photoshoots',
        description:
          'Produce seasonal campaign imagery and product variations for a fraction of traditional production costs.',
        iconName: 'DollarSign',
      },
      {
        title: 'Lighting & Reflection Matching',
        description:
          'Generates realistic floor reflections, surface shadows, and directional highlights matching your product.',
        iconName: 'Sun',
      },
      {
        title: 'Amazon & Shopify Ready',
        description:
          'Export directly to high-resolution square (2000x2000px) and banner formats approved by e-commerce marketplaces.',
        iconName: 'ShoppingBag',
      },
      {
        title: '3D Surface Wrapping',
        description: 'Wrap your label designs onto 3D bottles, boxes, pouches, mugs, and apparel realistically.',
        iconName: 'Box',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Upload product packshot',
        description: 'Drop your product photo or transparent label graphic.',
      },
      {
        step: '02',
        title: 'Pick lifestyle environment',
        description: 'Choose a luxury bathroom, kitchen counter, wooden table, or studio pedestal.',
      },
      {
        step: '03',
        title: 'Generate & export',
        description: 'Export multiple lighting angles and marketing variations in minutes.',
      },
    ],
    faqs: [
      {
        question: 'Does this work for packaging labels?',
        answer: 'Yes! You can project flat label artwork onto 3D packaging with natural lighting curvature.',
      },
      {
        question: 'Will my product geometry be distorted?',
        answer: 'No, your actual product is preserved faithfully with shadows and reflections rendered around it.',
      },
      {
        question: 'Can I generate seasonal variants?',
        answer: 'Yes, effortlessly switch between holiday, summer, minimalist, and luxury environments.',
      },
    ],
    relatedSlugs: ['mockup-generator', 'change-background', 'ai-image-generator'],
  },
  'ai-photo-editor': {
    slug: 'ai-photo-editor',
    title: 'AI Photo Editor',
    metaTitle: 'Free AI Photo Editor Online — Retouch, Filter & Enhance | Kreathief',
    metaDescription:
      'All-in-one AI photo editor for creators and brands. Retouch portraits, adjust colors, apply artistic filters, add typography, and erase blemishes.',
    badge: 'Pro Photo Studio',
    headline: 'All-in-one AI photo editor right in your browser.',
    subheadline:
      'Combine generative AI tools with fine-grained layer editing: color grading, curves, lighting adjustments, and typography on an infinite canvas.',
    heroCta: 'Start Editing Free',
    editorToolParam: 'editor',
    demoType: 'eraser',
    benefits: [
      {
        title: 'Generative Retouching',
        description: 'Smooth skin blemishes, enhance eyes, retouch clothing, and remove unwanted background clutter.',
        iconName: 'Wand',
      },
      {
        title: 'Pro Color Grading',
        description: 'Fine-tune exposure, contrast, saturation, temperature, vignette, and film grain in real time.',
        iconName: 'Sliders',
      },
      {
        title: 'Layer-Based Compositing',
        description: 'Stack multiple images, graphics, vector shapes, and text layers with full blend mode support.',
        iconName: 'Layers',
      },
      {
        title: 'Zero Latency WebGL Engine',
        description: 'Butter-smooth 60fps canvas performance with hardware-accelerated filters and instant preview.',
        iconName: 'Zap',
      },
    ],
    steps: [
      { step: '01', title: 'Open your photo', description: 'Upload any JPEG, PNG, or RAW export into the editor.' },
      {
        step: '02',
        title: 'Enhance with AI tools',
        description: 'Apply smart retouching, lighting correction, and style filters.',
      },
      {
        step: '03',
        title: 'Add text & export',
        description: 'Add branded typography, logos, and export in 4K resolution.',
      },
    ],
    faqs: [
      {
        question: 'Is the photo editor browser-based?',
        answer: 'Yes, Kreathief runs 100% in your browser without requiring hefty desktop installs or plugins.',
      },
      {
        question: 'Are my edits saved automatically?',
        answer: 'Yes, your projects are saved locally and synced to your cloud account in real time.',
      },
      {
        question: 'Can I edit high-resolution 40MP photos?',
        answer: 'Yes, our WebGL canvas handles large camera files with GPU-accelerated rendering.',
      },
    ],
    relatedSlugs: ['image-upscaler', 'magic-eraser', 'change-background'],
  },

  'streetwear-mockups': {
    slug: 'streetwear-mockups',
    segmentAlias: 'streetwear-brands',
    category: 'segment',
    title: 'Streetwear & Merch Mockup Studio',
    metaTitle: '300GSM Streetwear Mockup Generator — 3D Puff Print & Hoodies | Kreathief',
    metaDescription:
      'Create drop-ready streetwear mockups on boxy tees, heavyweight hoodies and acid-wash blanks, with 3D puff ink, cracked plastisol and AI lookbooks.',
    badge: 'For Streetwear Brands & Labels',
    headline: 'Drop-ready 300GSM streetwear mockups with real 3D puff ink.',
    subheadline:
      'Wrap graphics onto boxy heavyweight tees, 480GSM loopback hoodies, and acid-wash blanks. Simulate raised 3D puff print, cracked vintage plastisol, garment dye recoloring, and logo-safe AI editorial scenes in seconds.',
    heroCta: 'Launch Streetwear Studio',
    editorToolParam: 'mockup',
    demoType: 'mockup',
    benefits: [
      {
        title: '3D Puff Print & Vintage Cracked Plastisol',
        description:
          'Go beyond flat PNG overlays with physical bevel-embossed 3D puff ink, distressed washed plastisol, metallic screen print, and high-thread embroidery finishes.',
        iconName: 'Cube',
      },
      {
        title: 'Heavyweight Cut-and-Sew Blanks (300-500GSM)',
        description:
          'Curated studio blanks built for independent fashion labels: drop-shoulder boxy tees, heavyweight hoodies, unstructured caps, varsity jackets, and woven neck tags.',
        iconName: 'Layers',
      },
      {
        title: 'Universal Dark & Light Garment Dye Recoloring',
        description:
          'Dial in exact Pantone-matched onyx, washed charcoal, forest, or bone colorways while preserving authentic cotton weave, seam stitching, and natural shadows.',
        iconName: 'Palette',
      },
      {
        title: 'Logo-Safe AI Editorial Lookbooks',
        description:
          'Generate concrete studio, golden-hour rooftop, or rain-slicked streetwear editorial scenes around your garment while keeping your typography and artwork 100% pixel-locked.',
        iconName: 'Shield',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Pick a heavyweight blank or upload your own sample',
        description:
          'Choose from 300GSM boxy tees and 480GSM hoodies, or drop a phone photo of your own cut-and-sew sample for 1-click surface detection.',
      },
      {
        step: '02',
        title: 'Select ink finish & garment colorway',
        description:
          'Apply 3D Puff Ink, Vintage Cracked, or Screen Print, knock out white backgrounds automatically, and match your drop colorway.',
      },
      {
        step: '03',
        title: 'Export 2400px masters & 3-slide lookbooks',
        description:
          'Download crisp 2400px Shopify product shots plus a 3-slide Instagram carousel (Studio Hero, 1.85x Macro Ink Detail, and Editorial Scene).',
      },
    ],
    faqs: [
      {
        question: 'Will AI scene generation warp or garble my brand logo and small neck-tag text?',
        answer:
          'Never. Kreathief locks a binary mask over your physically warped artwork and garment pixels, outpainting and relighting only the surrounding studio or street environment.',
      },
      {
        question: 'Does it handle artwork with solid white backgrounds or intricate halftones?',
        answer:
          'Yes. Smart 4-Corner White-Box Knockout strips flat white artboard backgrounds automatically while preserving internal white ink highlights and transparent die-cut PNG edges.',
      },
      {
        question: 'Can I recolor black or dark charcoal hoodies into custom earth tones?',
        answer:
          'Yes. Our normalized foreground luminance compositor recolors both dark onyx and light bone garments cleanly without muddying fabric highlights or shadows.',
      },
      {
        question: 'Are 2400px exports cleared for Shopify drops and paid Instagram ads?',
        answer:
          'Yes. Every export includes full commercial rights for lookbooks, pre-order drops, Shopify product pages, and paid social campaigns.',
      },
    ],
    relatedSlugs: ['mockup-generator', 'vectorizer', 'smart-resize'],
  },

  'creative-studios-agencies': {
    slug: 'creative-studios-agencies',
    segmentAlias: 'creative-studios',
    category: 'segment',
    title: 'Brand Identity & Studio Presentation Suite',
    metaTitle: 'Brand Identity Mockups & Packaging Renders for Creative Studios | Kreathief',
    metaDescription:
      'Win client pitches with luxury packaging mockups, gold foil stamping, typography warps and multi-client brand kits in one browser design studio.',
    badge: 'For Creative Studios & Brand Designers',
    headline: 'Win client pitch decks with 2400px studio packaging & identity renders.',
    subheadline:
      'Present visual identities across luxury rigid boxes, 600GSM cotton stationery, gold foil stamps, and architectural signage—paired with live OpenType vector warp and multi-client brand kits.',
    heroCta: 'Open Brand Studio',
    editorToolParam: 'mockup',
    demoType: 'styles',
    benefits: [
      {
        title: 'Gold Foil, Blind Deboss & Spot UV Physics',
        description:
          'Simulate specular metallic gold and silver foil stamping, deep letterpress debossing, and gloss UV varnish across textured paper stocks and rigid packaging.',
        iconName: 'Sparkles',
      },
      {
        title: 'Editorial Print, Packaging & Vinyl Templates',
        description:
          'Stage identity systems on magnetic rigid boxes, kraft mailers, 180g gatefold vinyl sleeves, gallery frames, architectural wayfinding, and embossed stationery.',
        iconName: 'Box',
      },
      {
        title: 'Live OpenType Vector Warp & 60+ Art Movements',
        description:
          'Pair real-time bezier typography warping and SVG vectorization with 60+ curated design systems—from Swiss International and Bauhaus to brutalist editorial.',
        iconName: 'PenTool',
      },
      {
        title: 'Instant 3-Slide Client Presentation Packs',
        description:
          'Generate cohesive Studio Hero, Macro Material Detail, and Architectural Context slides ready to drop straight into Figma, Keynote, or pitch PDFs.',
        iconName: 'Grid',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Load your client identity & brand kit',
        description: 'Import SVG logomarks, custom typography, and brand HEX palettes onto an infinite WebGL artboard.',
      },
      {
        step: '02',
        title: 'Stage across physical substrates',
        description:
          'Wrap marks onto rigid packaging, stationery, apparel, and signage with calibrated 4-corner perspective and tactile print finishes.',
      },
      {
        step: '03',
        title: 'Export 2400px pitch deck plates',
        description:
          'Copy HD renders directly to your clipboard for Figma/Slides or batch-export 2400px PNG presentation plates in seconds.',
      },
    ],
    faqs: [
      {
        question: 'Why use Kreathief instead of downloading 500MB Photoshop PSD mockups?',
        answer:
          'Kreathief runs directly in your browser with zero smart-object lag, instant print-finish switching (foil, deboss, screen print), and 1-click Copy HD straight into Figma or Pitch.',
      },
      {
        question: 'Can we use our client custom fonts and SVG vectors?',
        answer:
          'Yes. Upload custom OTF/TTF/WOFF fonts and crisp SVG logomarks, edit bezier anchor points directly on canvas, and organize multiple client Brand Kits.',
      },
      {
        question: 'Can we turn a client phone photo of custom packaging into a reusable mockup?',
        answer:
          'Yes. Upload any photo of a custom box, bottle, or storefront and our Smart-Surface detector automatically maps the 4 perspective corners, substrate curvature, and studio lighting.',
      },
      {
        question: 'What resolution are client presentation exports?',
        answer:
          'Studio Master exports render at 2400px along the longest edge in lossless PNG format, crisp enough for 4K retina pitch decks and case study portfolios.',
      },
    ],
    relatedSlugs: ['design-styles', 'vectorizer', 'mockup-generator'],
  },

  'ecommerce-product-scenes': {
    slug: 'ecommerce-product-scenes',
    segmentAlias: 'ecommerce-dtc',
    category: 'segment',
    title: 'DTC Product Staging & Ad Creative Studio',
    metaTitle: 'AI Product Staging & Multi-Format Ad Creative for DTC Brands | Kreathief',
    metaDescription:
      'Turn one product photo into Shopify product scenes and Meta or TikTok ad creatives, with pixel-locked labels and zero AI text distortion.',
    badge: 'For E-Commerce & DTC Growth Teams',
    headline: 'Turn one product shot into studio lifestyle scenes & paid social ads.',
    subheadline:
      'Auto-detect perspective on custom packaging photos in 1 click, stage SKUs on marble counters or sunlit pedestals with 100% pixel-locked labels, and resize winners for Meta, TikTok, and Shopify.',
    heroCta: 'Stage Your Product Free',
    editorToolParam: 'mockup',
    demoType: 'resize',
    benefits: [
      {
        title: '100% Pixel-Locked Labels (Zero Mutated Copy)',
        description:
          'Standard AI image generators scramble ingredient lists and brand logos. Kreathief pixel-locks your exact product and label while synthesizing studio lighting and scenes around it.',
        iconName: 'Shield',
      },
      {
        title: '1-Click Custom Photo Smart-Surface Detection',
        description:
          'Snap a phone photo of your blank bottle, pouch, mailer box, or mug—Kreathief automatically detects perspective corners, cylindrical curve, and light direction.',
        iconName: 'Maximize',
      },
      {
        title: '3-Slide PDP & Paid Social Lookbook Packs',
        description:
          'Generate clean Marketplace Hero, 1.85x Macro Texture Detail, and Lifestyle Context shots in one batch to lift Shopify product-page conversion rates.',
        iconName: 'ShoppingBag',
      },
      {
        title: 'Constraint-Aware Multi-Format Ad Resize',
        description:
          'Adapt winning static creatives across 1:1 Meta Feed, 4:5 Portrait, 9:16 TikTok/Reels Stories, and 16:9 banners in one click without squashed headlines.',
        iconName: 'Layers',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Upload your SKU photo or packaging label',
        description:
          'Drop a product packshot to isolate its background in 1 click, or wrap your flat label artwork onto 3D bottles, cans, pouches, and boxes.',
      },
      {
        step: '02',
        title: 'Direct your lifestyle scene & lighting',
        description:
          'Select curated marble, botanical, or sunlit concrete scenes—or prompt a custom lifestyle backdrop with guaranteed logo preservation.',
      },
      {
        step: '03',
        title: 'Resize for every ad placement & export',
        description:
          'Add headline hooks, auto-resize into 1:1, 4:5, and 9:16 ad variations, and batch-download campaign-ready PNGs and MP4 motion spots.',
      },
    ],
    faqs: [
      {
        question: 'How do you prevent AI from ruining fine-print regulatory text on supplement or skincare labels?',
        answer:
          'Our Hybrid AI Scene Director masks and restores your original high-resolution product and warped label pixels after background synthesis and relighting, guaranteeing 0% text mutation.',
      },
      {
        question: 'Does cylindrical wrapping work on curved bottles, cans, and coffee mugs?',
        answer:
          'Yes. Parametric cylindrical arc warping and directional specular highlights wrap labels naturally around curved vessels instead of pasting them flat.',
      },
      {
        question: 'Can our growth team resize one ad concept for Meta, TikTok, and Google Display at once?',
        answer:
          'Yes. Smart Resize generates independent, editable 1:1, 4:5, 9:16, and 16:9 artboards side-by-side while preserving typography hierarchy and padding.',
      },
      {
        question: 'How much faster is this than traditional DTC studio shoots?',
        answer:
          'Teams launch seasonal campaigns, flavor extensions, and A/B ad creative variants in under 5 minutes without shipping physical samples or waiting weeks for studio retouching.',
      },
    ],
    relatedSlugs: ['product-staging', 'smart-resize', 'background-remover'],
  },
  'explode-image-to-layers': {
    slug: 'explode-image-to-layers',
    category: 'tool',
    title: 'Explode Image to Editable Layers',
    metaTitle: 'Explode Any Flat Image or Poster into Editable Layers Online | Kreathief',
    metaDescription:
      'Decompile flat PNG, JPG, and AI-generated posters into separate editable text, background, and foreground layers in seconds with Kreathief.',
    badge: 'Layer Decompiler',
    headline: 'Explode Flat Images into Editable Layers.',
    subheadline:
      'Upload any poster, flyer, or AI artwork and split typography, cutouts, and backgrounds into independent layers you can move, edit, and re-export.',
    heroCta: 'Explode an Image Now',
    editorToolParam: 'explode',
    demoType: 'bg_remove',
    benefits: [
      {
        title: 'Semantic Layer Separation',
        description:
          'Automatically isolates foreground subjects, background plates, and text regions into editable canvas layers.',
        iconName: 'Layers',
      },
      {
        title: 'Editable Typography Recovery',
        description: 'Replace headlines, prices, and event dates on flattened graphics without starting over.',
        iconName: 'Type',
      },
      {
        title: 'Clean Inpainted Backplates',
        description: 'Automatically fills behind extracted objects so you can reposition subjects freely.',
        iconName: 'Sparkles',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Upload Any Flat Graphic',
        description: 'Drop a PNG, JPG, or AI-generated poster onto the canvas.',
      },
      {
        step: '02',
        title: 'Run Explode to Layers',
        description: 'Kreathief decompiles subjects, text, and background into stacked layers.',
      },
      {
        step: '03',
        title: 'Edit & Re-Export',
        description: 'Swap copy, change colors, and export print-ready or social formats.',
      },
    ],
    faqs: [
      {
        question: 'What types of images work best with Explode to Layers?',
        answer:
          'Marketing flyers, social posters, product shots, and AI-generated concepts with clear foreground subjects and text.',
      },
      {
        question: 'Can I edit the separated layers afterward?',
        answer:
          'Yes. Every extracted element becomes a standard Kreathief layer with opacity, blend modes, filters, and transform controls.',
      },
    ],
    relatedSlugs: ['ai-brand-poster-maker', 'background-remover', 'psd-editor-online'],
  },
  'cmyk-print-pdf': {
    slug: 'cmyk-print-pdf',
    category: 'tool',
    title: 'Print Design & CMYK PDF Export',
    metaTitle: 'Print Design Tool: 300 DPI CMYK PDF Export | Kreathief',
    metaDescription:
      'Online print design tool for flyers, posters and business cards. Soft-proof CMYK colors and export 300 DPI print-ready PDFs with bleed and crop marks.',
    badge: 'Print Production',
    headline: 'Print Design, Press-Ready: 300 DPI CMYK PDFs in Your Browser.',
    subheadline:
      'Kreathief is a browser-based print design studio. Lay out flyers, posters, business cards and packaging, soft-proof CMYK colors on the canvas, and export press-ready 300 DPI PDFs with bleed and crop marks, no Acrobat or desktop software required.',
    overview: [
      'Print design is where screen colors meet ink on paper. Bright RGB greens, electric blues and neon pinks often look dull once printed, small text near the trim line gets cut off, and low-resolution photos turn soft. Kreathief catches these problems before you send a file to the printer, so the job comes back looking the way you designed it.',
      'Start from a print size preset such as A4, A5, US Letter, a 3.5 x 2 inch business card or an A3 poster, or upload an existing layout. Design with editable text, vector shapes and photos, or let the AI Design Director draft a layout from a short brief. Everything stays editable, so last-minute price or date changes take seconds.',
      'When you are ready, turn on CMYK soft-proofing to see out-of-gamut colors on the canvas, run Print Preflight to check bleed, safe zones and image resolution, and export a 300 DPI print PDF with 3 mm bleed, crop marks and a FOGRA39, SWOP or GRACoL output profile. The PDF works with commercial printers and online print services.',
    ],
    heroCta: 'Open CMYK Print Studio',
    editorToolParam: 'cmyk-pdf',
    demoType: 'resize',
    benefits: [
      {
        title: 'Live CMYK Soft-Proofing',
        description: 'Toggle press simulation directly on the canvas to catch out-of-gamut shifts before printing.',
        iconName: 'Printer',
      },
      {
        title: '300 DPI Press-Ready Output',
        description: 'Server-backed CMYK PDF generation built for flyers, business cards, packaging, and posters.',
        iconName: 'Check',
      },
      {
        title: 'Bleed & Safe Zone Guides',
        description:
          'Built-in print margins and interactive pixel-distance guides keep critical copy away from trim lines.',
        iconName: 'Layers',
      },
      {
        title: 'Print Preflight Checks',
        description:
          'One-click checks for missing bleed, low-resolution images and low-contrast text, with automatic fixes.',
        iconName: 'Check',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Design or Import Artwork',
        description: 'Start from a print size preset or upload an existing layout.',
      },
      {
        step: '02',
        title: 'Soft-Proof and Preflight',
        description: 'Check CMYK color accuracy, bleed, safe zones and image resolution on the canvas.',
      },
      {
        step: '03',
        title: 'Export Print PDF',
        description: 'Download a 300 DPI CMYK PDF with bleed and crop marks, ready for commercial printers.',
      },
    ],
    faqs: [
      {
        question: 'What file format and specifications do I need to provide for printing?',
        answer:
          "Most printers ask for a high-resolution PDF with bleed. Kreathief exports print PDFs at 300 DPI with 3 mm bleed, crop marks and a CMYK output profile (FOGRA39, SWOP or GRACoL). Set your trim size first using a preset such as A4, A5, US Letter, a business card or an A3 poster, and check your printer's spec sheet for any special bleed or color requirements.",
      },
      {
        question: 'Do I need to supply the copy, images, logo and brand guidelines, or can the tool create them?',
        answer:
          'Either works. Upload your own logo, photos and brand guidelines to build a Brand Kit, or let the AI Design Director draft headlines, generate imagery and compose a layout from a short brief. Every element stays editable.',
      },
      {
        question: 'How many design revisions are included, and what happens if I need more?',
        answer:
          'Revisions are unlimited. Kreathief is a self-serve design tool rather than an agency, so you can edit and re-export as often as you need, and version history lets you roll back to an earlier version.',
      },
      {
        question: 'How can I check that colors, fonts, images and layout will reproduce correctly in print?',
        answer:
          'Turn on CMYK soft-proofing to highlight out-of-gamut colors on the canvas, then run Print Preflight to check bleed, safe-zone margins, image resolution and text contrast. Text is flattened into the 300 DPI print PDF, so fonts print exactly as you see them even if your printer does not have them installed.',
      },
      {
        question: 'What should I review carefully before approving the final artwork?',
        answer:
          'Check spelling, names, phone numbers, dates, prices and web addresses; confirm the trim size and that backgrounds extend into the bleed; keep important text inside the safe zone; make sure photos pass the 300 DPI check; and review the CMYK soft-proof for color shifts.',
      },
      {
        question: 'Will I receive editable source files as well as print-ready files, and who can use them afterward?',
        answer:
          'Yes. Your project stays fully editable in Kreathief, and you can also export SVG and layered PSD files alongside the print PDF. Everything you create is yours with full commercial rights, with no royalties or attribution required.',
      },
      {
        question: 'What happens if the printer finds a problem with the supplied artwork?',
        answer:
          'The most common rejections are missing bleed, low-resolution images and RGB color files. Print Preflight flags these before you export, and if a printer still asks for a change you can fix the layer and re-export a new PDF in seconds.',
      },
      {
        question:
          'Do I need to arrange a proof before the full print run, and how could it differ from the final result?',
        answer:
          'For color-critical jobs such as brand colors or packaging, order a hard proof from your printer. On-screen soft-proofing simulates standard ink profiles, but paper stock, coatings and press calibration can still shift colors slightly, especially bright neons and deep blues.',
      },
      {
        question: 'How much does print design in Kreathief cost?',
        answer:
          'Designing in the browser is free with no credit card required. High-resolution CMYK print PDF export is included in Kreathief Pro; see the pricing section on the homepage for current plans.',
      },
    ],
    relatedSlugs: ['psd-editor-online', 'ai-brand-poster-maker', 'smart-resize'],
  },
  'psd-editor-online': {
    slug: 'psd-editor-online',
    category: 'tool',
    title: 'Free Online PSD Editor',
    metaTitle: 'Free Online PSD Editor — Open & Edit Photoshop Files in Browser | Kreathief',
    metaDescription:
      'Open, inspect, and edit multi-layer Photoshop PSD files directly in your browser with preserved text, masks, blend modes, and instant PNG/PDF export.',
    badge: 'PSD Compatible',
    headline: 'Open & Edit Photoshop PSD Files in Your Browser.',
    subheadline:
      'Skip heavy desktop installs. Drop any .psd file to edit layers, swap copy, adjust blend modes, and export web or print assets.',
    heroCta: 'Open a PSD File',
    editorToolParam: 'psd',
    demoType: 'eraser',
    benefits: [
      {
        title: 'Multi-Layer PSD Parsing',
        description: 'Dedicated Web Worker PSD parser preserves layer hierarchy, opacity, blend modes, and bounds.',
        iconName: 'Layers',
      },
      {
        title: 'Zero Software Installation',
        description: 'Works offline-ready in Chrome, Safari, Edge, and mobile browsers with local IndexedDB caching.',
        iconName: 'Sparkles',
      },
      {
        title: 'AI Enhancement Ready',
        description: 'Combine imported PSD layers with AI background removal, upscaling, and CMYK PDF export.',
        iconName: 'Wand2',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Drop Your .PSD File',
        description: 'Drag any Photoshop file onto the Kreathief workspace.',
      },
      {
        step: '02',
        title: 'Edit Layers & Text',
        description: 'Toggle visibility, adjust opacity, replace assets, or run AI tools.',
      },
      { step: '03', title: 'Export Anywhere', description: 'Download as PNG, WebP, SVG, or 300 DPI CMYK PDF.' },
    ],
    faqs: [
      {
        question: 'Are my PSD files uploaded to a third-party server to be parsed?',
        answer: 'No. Kreathief parses PSD layer structures locally in your browser using a dedicated Web Worker.',
      },
      {
        question: 'Is there a file size limit for PSD uploads?',
        answer: 'Kreathief validates PSD headers and supports files up to 100 MB.',
      },
    ],
    relatedSlugs: ['explode-image-to-layers', 'cmyk-print-pdf', 'magic-eraser'],
  },
  'ai-brand-poster-maker': {
    slug: 'ai-brand-poster-maker',
    category: 'tool',
    title: 'AI Brand Poster Maker',
    metaTitle: 'AI Brand Poster Maker — On-Brand Flyers & Campaigns in Seconds | Kreathief',
    metaDescription:
      'Extract your brand colors, fonts, and logo from any URL or PDF and generate on-brand posters, event flyers, and multi-channel campaigns automatically.',
    badge: 'Brand Director',
    headline: 'Generate On-Brand Posters from Your Brand Kit.',
    subheadline:
      'Paste your website URL to auto-extract colors, typography, and guardrails, then let Kreathief compose editable campaign posters.',
    heroCta: 'Create a Brand Poster',
    editorToolParam: 'poster-maker',
    demoType: 'styles',
    benefits: [
      {
        title: 'URL & PDF Brand Extraction',
        description: 'Auto-extract logos, hex palettes, font pairings, and forbidden-word guardrails in one click.',
        iconName: 'Sparkles',
      },
      {
        title: 'Editable Multi-Format Packs',
        description:
          'Multiply a single hero poster into Instagram, Story, LinkedIn, and print artboards simultaneously.',
        iconName: 'Templates',
      },
      {
        title: 'Consistent Subject Locking',
        description: 'Pin your product cutout or mascot so every campaign variant preserves exact packaging geometry.',
        iconName: 'Lock',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Import Your Brand URL',
        description: 'Paste your site or upload brand guidelines to build a Brand Kit.',
      },
      {
        step: '02',
        title: 'Describe Your Poster',
        description: 'Prompt the AI Director with your offer, date, and call to action.',
      },
      {
        step: '03',
        title: 'Refine & Export',
        description: 'Fine-tune every layer, proof in CMYK, and export for print or social.',
      },
    ],
    faqs: [
      {
        question: 'Can I enforce brand colors and forbidden words automatically?',
        answer: 'Yes. Brand Kits include palette tokens, typography rules, and guardrail checks inside the editor.',
      },
      {
        question: 'Are generated posters locked as flat images?',
        answer: 'No. Kreathief builds layered compositions so every headline, badge, and image remains editable.',
      },
    ],
    relatedSlugs: ['explode-image-to-layers', 'cmyk-print-pdf', 'design-styles'],
  },
  'safe-zone-checker': {
    slug: 'safe-zone-checker',
    title: 'TikTok, Reels & Shorts Safe-Zone Checker',
    metaTitle: 'Free TikTok, Instagram Reels & YouTube Shorts Safe-Zone Checker | Kreathief',
    metaDescription:
      'Upload any 9:16 cover, flyer, or video frame to preview exact TikTok, Instagram Reels, and YouTube Shorts UI danger zones in your browser. Free with instant PNG proof export.',
    badge: 'Free Creator Utility',
    headline: 'Check TikTok, Reels & Shorts Safe Zones Before You Post.',
    subheadline:
      'Preview exact 1080x1920 UI overlays for TikTok, Instagram Reels, and YouTube Shorts so captions, like buttons, and headers never cover your headline or CTA.',
    heroCta: 'Open 9:16 Canvas in Kreathief',
    editorToolParam: 'smart-resize',
    demoType: 'resize',
    benefits: [
      {
        title: 'Exact 1080x1920 Platform Overlays',
        description:
          'Toggle live between TikTok, Instagram Reels, and YouTube Shorts UI chrome zones with pixel-calibrated danger shading.',
        iconName: 'Layout',
      },
      {
        title: '100% Private In-Browser Preview',
        description:
          'Your video covers and campaign flyers never leave your device — instant zero-upload HTML5 Canvas inspection.',
        iconName: 'Lock',
      },
      {
        title: '1-Click Annotated Proof Download',
        description:
          'Export a shareable PNG proof showing safe-zone boundaries for your editor, client, or social team in one click.',
        iconName: 'Download',
      },
      {
        title: 'Instant Studio Reflow',
        description:
          'Need to move blocked text? Jump straight into Kreathief Studio with a pre-sized 9:16 canvas and editable layers.',
        iconName: 'Sparkles',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Drop your 9:16 cover or flyer',
        description: 'Upload any PNG, JPG, or WebP vertical graphic right in your browser.',
      },
      {
        step: '02',
        title: 'Switch platforms live',
        description: 'Compare TikTok, Instagram Reels, and YouTube Shorts UI danger zones instantly.',
      },
      {
        step: '03',
        title: 'Download proof or fix in Studio',
        description: 'Export the annotated safe-zone proof PNG or adjust text layers inside Kreathief.',
      },
    ],
    faqs: [
      {
        question: 'What are the 2027 safe-zone dimensions for TikTok and Reels?',
        answer:
          'On a 1080x1920 (9:16) canvas, keep vital headlines and CTAs at least 220px below the top edge, 420px above the bottom edge, 60px from the left, and 170px from the right edge so captions and engagement buttons never cover them.',
      },
      {
        question: 'Is the Safe-Zone Checker completely free without signing up?',
        answer:
          'Yes. You can check unlimited graphics and download annotated safe-zone proofs right in your browser with no account required.',
      },
    ],
    relatedSlugs: ['smart-resize', 'cmyk-print-pdf', 'ai-brand-poster-maker'],
  },
  'app-icon-generator': {
    slug: 'app-icon-generator',
    title: 'App Icon & Launch Pack Generator',
    metaTitle: 'Free App Icon Generator (iOS Xcode, Android Adaptive, Favicon.ico & OG Card) | Kreathief',
    metaDescription:
      'Generate a complete 30-file App Icon Launch Pack ZIP in your browser: iOS AppIcon.appiconset with Contents.json, Android mipmaps + adaptive icon, multi-res favicon.ico, site.webmanifest, and 1200x630 OpenGraph card. 100% free.',
    badge: 'Free Developer & Indie Utility',
    headline: 'Generate Every iOS, Android, PWA & Favicon Size in One Click.',
    subheadline:
      'Drop any square logo or design to preview live iOS squircle, Android adaptive circle, macOS dock, and 16px browser tab icons — then export a ready-to-ship Launch Pack ZIP with zero sign-up.',
    heroCta: 'Design Custom 3D App Icon in Kreathief',
    editorToolParam: 'app-icon',
    demoType: 'resize',
    benefits: [
      {
        title: 'Drop-In Xcode & Android Bundles',
        description:
          'Exports a complete ios/AppIcon.appiconset folder with valid Contents.json plus Android Play Store 512px, mipmap densities, and 432px adaptive foreground icons.',
        iconName: 'Layers',
      },
      {
        title: 'Real Multi-Resolution favicon.ico + PWA',
        description:
          'Encodes a crisp multi-step downscaled binary favicon.ico (16/32/48px), apple-touch-icon, maskable 512px PWA icon, site.webmanifest, and copy-paste HTML head tags.',
        iconName: 'Code',
      },
      {
        title: 'Auto-Composed 1200x630 Social OG Card',
        description:
          'Includes a studio-lit OpenGraph launch card featuring your squircle app icon, app title, and tagline for crisp previews on X, LinkedIn, Slack, and iMessage.',
        iconName: 'Sparkles',
      },
      {
        title: '100% Private In-Browser Processing',
        description:
          'Every PNG, binary ICO, and ZIP archive is rendered locally on your machine with zero server uploads and zero watermarks.',
        iconName: 'Lock',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Upload your icon or logo',
        description: 'Drop any PNG, SVG, WebP, or JPG artwork and adjust padding or gradient backing live.',
      },
      {
        step: '02',
        title: 'Preview across every OS',
        description:
          'Inspect iOS squircle, Android adaptive circle, macOS dock, and 16px browser tab clarity in Light or Dark mode.',
      },
      {
        step: '03',
        title: 'Download your Launch Pack ZIP',
        description: 'Grab all 30 production assets, Xcode Contents.json, favicon.ico, and HTML tags in one click.',
      },
    ],
    faqs: [
      {
        question: 'What sizes are included in the App Icon Launch Pack ZIP?',
        answer:
          'The ZIP includes 10 iOS AppIcon sizes (40px to 1024px) plus Xcode Contents.json, 7 Android sizes (Play Store 512px, mdpi-xxxhdpi mipmaps, and 432px adaptive foreground), Web/PWA icons (16/32/48/180/192/512/maskable + real multi-res favicon.ico + site.webmanifest + head-tags.html), and a 1200x630 OpenGraph launch card.',
      },
      {
        question: 'Does the iOS icon stay full-bleed square without baked-in rounded corners?',
        answer:
          'Yes. Apple rejects App Store icons with transparent rounded corners, so our iOS exports stay full-bleed square while the live preview shows the exact iOS squircle mask.',
      },
      {
        question: 'Can I also export App Icon Launch Packs from designs I make in Kreathief Studio?',
        answer:
          'Yes. Open the Export modal inside the Kreathief Editor and click App Icon Pack (.ZIP) to export your active artboard directly as a complete multi-platform launch bundle.',
      },
    ],
    relatedSlugs: ['safe-zone-checker', 'mockup-generator', 'ai-brand-poster-maker'],
  },
  'church-club-flyer-maker': {
    slug: 'church-club-flyer-maker',
    badge: 'FREE VIRAL TOOL',
    title: 'Church & Club Flyer Maker',
    metaTitle: 'Free Nigerian Church & Club DJ Flyer Maker Online — 3D Cutouts | Kreathief',
    metaDescription:
      'Design Sunday Service, Night of Fire Vigil, Detty December Club, and DJ posters in minutes with 30+ editable templates, smart photo portrait frames, and 1,300+ free 3D cutouts.',
    headline: 'Design Studio-Grade Church & Club Flyers in 60 Seconds',
    subheadline:
      'Start from ready-to-edit Nigerian Church, Revival, Detty December Club, and DJ poster templates with drag-and-drop 3D portrait rings, heavenly light rays, stage smoke, and zero watermarks.',
    heroCta: 'Start Designing Free',
    category: 'tool',
    editorToolParam: 'templates',
    demoType: 'styles',
    benefits: [
      {
        title: 'Smart 3D Portrait Frames',
        description:
          'Drop a Pastor or DJ portrait directly onto gold minister rings or neon rave frames to auto-clip and center it behind the 3D rim.',
        iconName: 'Image',
      },
      {
        title: '1,300+ Transparent 3D Cutouts',
        description:
          'Access gold microphones, Bibles, doves, disco balls, DJ mixers, champagne sparklers, and Lagos landmarks without hunting for PNGs.',
        iconName: 'Box',
      },
      {
        title: 'Stage Smoke & Heavenly Light Rays',
        description:
          'Layer scalable SVG sunbeams, gold dust bokeh, RGB club lasers, and dry-ice fog with crisp 4K WYSIWYG export.',
        iconName: 'Sparkles',
      },
      {
        title: '1-Tap WhatsApp Client Review',
        description:
          'Send a zero-login approval link straight on WhatsApp so pastors, promoters, or clients can approve in one tap.',
        iconName: 'Share',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Pick a Church or Club 3D Template',
        description:
          'Choose from Sunday Service, Shiloh Convention, Vigil, Detty December Rave, or VIP Friday layouts.',
      },
      {
        step: '02',
        title: 'Drop Your Portrait & Edit Text',
        description:
          'Drop your guest minister or headliner DJ photo into the smart 3D ring and update date, venue, and time.',
      },
      {
        step: '03',
        title: 'Export 4K PNG, Print PDF, or MP4 Reel',
        description:
          'Download watermark-free high-DPI graphics or animate them into WhatsApp Status and Instagram Reels.',
      },
    ],
    faqs: [
      {
        question: 'Is the Church & Club Flyer Maker free to export without watermarks?',
        answer:
          'Yes. You can edit templates, swap 3D cutouts, and export 4K PNG, JPG, and print-ready PDF flyers completely watermark-free on Kreathief.',
      },
      {
        question: 'Can I edit flyers on my Android phone like PixelLab?',
        answer:
          'Yes. Kreathief includes smooth mobile pinch-to-zoom, two-finger pan, thumb-first bottom controls, and Low-Memory Canvas Mode for smooth Android editing.',
      },
    ],
    relatedSlugs: ['background-remover', 'app-icon-generator', 'ai-brand-poster-maker'],
  },
  'print-shops-branding-houses': {
    slug: 'print-shops-branding-houses',
    segmentAlias: 'print-shops',
    category: 'segment',
    title: 'Print Shops, Sign Makers & Commercial Branding Houses',
    metaTitle: 'Browser Print Design Studio for Print Shops & Branding Houses | Kreathief',
    metaDescription:
      'Replace desktop CorelDRAW friction with browser-native Pen Tool, Vector Booleans, layered PSD, and 300 DPI FOGRA39 CMYK PDFs with bleed & crop marks.',
    badge: 'Commercial Print & Sign Production',
    headline: 'Cut client flyer, banner, and merch prep to minutes on any computer.',
    subheadline:
      'Built for commercial print shops, branding houses, and sign makers who need real 300 DPI FOGRA39 CMYK PDFs with bleed and crop marks, Vector Booleans, and layered PSD handoffs without desktop license walls.',
    heroCta: 'Launch Print & Vector Studio',
    editorToolParam: 'draw',
    demoType: 'vector',
    benefits: [
      {
        title: '300 DPI FOGRA39 CMYK PDF + Bleed & Crop Marks',
        description:
          'Preview CMYK gamut shifts live on canvas, run automatic 300 DPI preflight checks, and export commercial press PDFs with trim boxes and crop marks.',
        iconName: 'Printer',
      },
      {
        title: 'Pen Tool & Vector Booleans (Weld, Trim, Intersect, Exclude)',
        description:
          'Clean up client logos, build roll-up banners, certificates, and die-cut signage vectors directly in Chrome or Safari on Mac and Windows.',
        iconName: 'PenTool',
      },
      {
        title: 'Non-Flattened PSD & Live SVG Exports Included Free',
        description:
          'Stop paying extra seat fees just to send editable multi-layer PSDs or clean SVG files to corporate and agency clients.',
        iconName: 'Layers',
      },
      {
        title: 'Paystack Naira Bulk Packs & Global Stripe Billing',
        description:
          'Start free with zero watermarks, or add affordable local Paystack NGN credit packs and Studio Pro seats for busy print counters.',
        iconName: 'Zap',
      },
    ],
    steps: [
      {
        step: '01',
        title: 'Pick your print size or import client SVG/PDF/PSD',
        description:
          'Start from A4 flyers, roll-up banners, business cards, or certificates — or import exported SVG/PDF artwork from legacy .cdr archives.',
      },
      {
        step: '02',
        title: 'Customize vectors, typography, and brand colors',
        description:
          'Edit every headline, QR code, vector shape, and logo with live snapping and multi-shape Booleans.',
      },
      {
        step: '03',
        title: 'Preflight & export press-ready 300 DPI CMYK PDF',
        description:
          'Verify margins and DPI in one click, then download a print-ready PDF with 3mm bleed and crop marks straight to your press queue.',
      },
    ],
    overview: [
      'Commercial print houses and branding studios handle dozens of fast-turnaround jobs every week: business cards, pull-up banners, event flyers, certificates, packaging labels, and branded merchandise. Desktop suites like CorelDRAW slow teams down with expensive updates and painful Mac installs, while basic online tools lack CMYK bleed, vector Booleans, and layered PSD export.',
      'Kreathief gives print shops a single browser workspace with 300 DPI FOGRA39 CMYK preflight, Pen Tool + multi-shape Vector Booleans, layered PSD and SVG exports, and local Paystack NGN + global Stripe billing.',
    ],
    faqs: [
      {
        question: 'Can my print shop run Kreathief on both MacBooks and Windows counter PCs?',
        answer:
          'Yes. Kreathief runs directly in Chrome, Safari, and Edge across macOS, Windows, and Chromebooks with offline IndexedDB crash recovery.',
      },
      {
        question: 'Does Kreathief include bleed, crop marks, and 300 DPI CMYK PDF export?',
        answer:
          'Yes. Export Modal includes a dedicated Print PDF preset with CMYK soft-proofing, 300 DPI preflight validation, trim boxes, bleed, and crop marks.',
      },
      {
        question: 'How do we migrate existing CorelDRAW (.cdr) client templates?',
        answer:
          'Binary .cdr files are proprietary to CorelDRAW. Export reusable legacy .cdr templates once as .svg or .pdf and import them into Kreathief to keep editing cleanly.',
      },
    ],
    relatedSlugs: ['coreldraw-alternative', 'cmyk-print-pdf', 'psd-editor-online'],
  },
  ...MINI_TOOL_SEO_PAGES,
};

export const SEGMENT_ALIASES: Record<string, string> = {
  'streetwear-brands': 'streetwear-mockups',
  streetwear: 'streetwear-mockups',
  'creative-studios': 'creative-studios-agencies',
  agencies: 'creative-studios-agencies',
  'ecommerce-dtc': 'ecommerce-product-scenes',
  ecommerce: 'ecommerce-product-scenes',
  dtc: 'ecommerce-product-scenes',
  'print-shops': 'print-shops-branding-houses',
  'sign-makers': 'print-shops-branding-houses',
};

export function resolveFeaturePage(slug?: string): FeaturePageData | undefined {
  if (!slug) {
    return undefined;
  }
  const normalized = slug.toLowerCase();
  if (FEATURES_DATA[normalized]) {
    return FEATURES_DATA[normalized];
  }
  const mappedSlug = SEGMENT_ALIASES[normalized];
  return mappedSlug ? FEATURES_DATA[mappedSlug] : undefined;
}
