import type { GraphNode, GraphWire, NodeGraph } from '../types/nodes';

/**
 * Deterministic, zero-latency Prompt-to-Pipeline Graph Builder.
 * Converts a natural-language creative workflow description into a wired,
 * topologically ordered Kreathief NodeGraph (0 AI credits, works offline).
 */
export function buildNodeGraphFromPrompt(rawPrompt: string): NodeGraph {
  const prompt = String(rawPrompt || '').trim();
  const lower = prompt.toLowerCase();
  const nodes: GraphNode[] = [];
  const wires: GraphWire[] = [];
  let nIdx = 0;
  let wIdx = 0;

  const pushNode = (type: string, settings: Record<string, unknown> = {}, col = 0, row = 0): GraphNode => {
    const node: GraphNode = {
      id: `ai_n${++nIdx}`,
      type,
      x: 60 + col * 300,
      y: 120 + row * 230,
      settings,
    };
    nodes.push(node);
    return node;
  };

  const connect = (from: GraphNode, fromPort: string, to: GraphNode, toPort: string) => {
    wires.push({
      id: `ai_w${++wIdx}`,
      fromNode: from.id,
      fromPort,
      toNode: to.id,
      toPort,
    });
  };

  let col = 0;
  let currentImageNode: GraphNode;
  let originalImageNode: GraphNode;

  // 1. Source Node Selection
  if (/\b(canvas|selected layer|current layer|my layer)\b/.test(lower)) {
    currentImageNode = pushNode('canvas-layer', {}, col++);
    originalImageNode = currentImageNode;
  } else if (/\b(upload|my photo|from computer)\b/.test(lower)) {
    currentImageNode = pushNode('image-upload', { src: '' }, col++);
    originalImageNode = currentImageNode;
  } else if (/\b(cutout|3d|nb3|church|club|dj|fruit|crown|bottle|free|0 credit)\b/.test(lower)) {
    const query =
      prompt
        .replace(
          /\b(create|build|make|with|and|then|filter|headline|text|compare|export|canvas|flyer|poster|4:5|9:16|1:1)\b/gi,
          ' '
        )
        .replace(/\s+/g, ' ')
        .trim() || 'gold crown';
    currentImageNode = pushNode('nb3-cutout', { query }, col++);
    originalImageNode = currentImageNode;
  } else {
    const promptNode = pushNode('text-prompt', { prompt: prompt || 'studio product shot, dramatic lighting' }, col++);
    const aiModelType = /\b(gemini|nano banana)\b/.test(lower) ? 'ai-gemini' : 'ai-flux';
    const genNode = pushNode(
      aiModelType,
      aiModelType === 'ai-gemini'
        ? { model: 'nano-banana-3', width: 1024, height: 1024 }
        : { model: 'flux-schnell', width: 1024, height: 1024 },
      col++
    );
    connect(promptNode, 'prompt', genNode, 'prompt');
    currentImageNode = genNode;
    originalImageNode = genNode;
  }

  // 2. Processing Stages
  if (/\b(remove bg|remove background|bg remove|transparent|isolate)\b/.test(lower)) {
    const bgNode = pushNode('bg-remove', {}, col++);
    connect(currentImageNode, 'image', bgNode, 'image');
    currentImageNode = bgNode;
  }

  if (/\b(upscale|4x|2x|high res|hd)\b/.test(lower)) {
    const upNode = pushNode('upscale', { scale: /\b4x\b/.test(lower) ? 4 : 2 }, col++);
    connect(currentImageNode, 'image', upNode, 'image');
    currentImageNode = upNode;
  }

  if (/\b(filter|grade|warm|neon|contrast|bright|vintage|sepia|bw|black and white)\b/.test(lower)) {
    const filterSettings = /\b(warm|gold|church)\b/.test(lower)
      ? { brightness: 108, contrast: 115, saturation: 115, sepia: 12 }
      : /\b(neon|club|dj|cyber)\b/.test(lower)
        ? { brightness: 104, contrast: 128, saturation: 135 }
        : /\b(bw|black and white|mono)\b/.test(lower)
          ? { brightness: 105, contrast: 125, saturation: 0, grayscale: 100 }
          : { brightness: 106, contrast: 114, saturation: 110 };
    const filterNode = pushNode('filter', filterSettings, col++);
    connect(currentImageNode, 'image', filterNode, 'image');
    currentImageNode = filterNode;
  }

  if (/\b(headline|text|title|caption|overlay|flyer|poster)\b/.test(lower)) {
    const headline = /\bchurch|sunday|vigil\b/.test(lower)
      ? 'NIGHT OF FIRE'
      : /\bclub|dj|party|lagos\b/.test(lower)
        ? 'DETTY DECEMBER'
        : 'NEW DROP';
    const textNode = pushNode(
      'text-overlay',
      { text: headline, fontSize: 80, fontWeight: 'bold', color: '#FFFFFF', x: 50, y: 82, shadow: true },
      col++
    );
    connect(currentImageNode, 'image', textNode, 'image');
    currentImageNode = textNode;
  }

  if (/\b(brand|brand kit)\b/.test(lower)) {
    const brandNode = pushNode(
      'brand-kit',
      { primaryColor: '#F59E0B', secondaryColor: '#1E1B4B', fontFamily: 'Montserrat' },
      col++
    );
    connect(currentImageNode, 'image', brandNode, 'image');
    currentImageNode = brandNode;
  }

  if (/\b(mockup|tshirt|t-shirt|hoodie|merch|mug)\b/.test(lower)) {
    const product = /\bhoodie\b/.test(lower) ? 'hoodie-black' : /\bmug\b/.test(lower) ? 'mug-ceramic' : 'tshirt-black';
    const mockupNode = pushNode('mockup-product', { product }, col++);
    connect(currentImageNode, 'image', mockupNode, 'image');
    currentImageNode = mockupNode;
  }

  if (/\b(9:16|whatsapp|reel|story|tiktok|4:5|instagram|16:9|youtube|resize)\b/.test(lower)) {
    const dims = /\b(9:16|whatsapp|reel|story|tiktok)\b/.test(lower)
      ? { platform: 'instagram-story', width: 1080, height: 1920 }
      : /\b(16:9|youtube)\b/.test(lower)
        ? { platform: 'youtube-thumb', width: 1280, height: 720 }
        : /\b(4:5)\b/.test(lower)
          ? { platform: 'instagram-portrait', width: 1080, height: 1350 }
          : { platform: 'instagram-square', width: 1080, height: 1080 };
    const resizeNode = pushNode('social-resize', dims, col++);
    connect(currentImageNode, 'image', resizeNode, 'image');
    currentImageNode = resizeNode;
  }

  if (/\b(compare|before|after|a\/b|split)\b/.test(lower) && currentImageNode.id !== originalImageNode.id) {
    const compareNode = pushNode('compare-ab', { split: 50 }, col++);
    connect(originalImageNode, 'image', compareNode, 'before');
    connect(currentImageNode, 'image', compareNode, 'after');
    currentImageNode = compareNode;
  }

  // 3. Output Node
  const isDownload = /\bdownload\b/.test(lower) && !/\bcanvas\b/.test(lower);
  const outNode = pushNode(
    isDownload ? 'export-download' : 'export-canvas',
    isDownload ? { format: 'png', quality: 100, dpi: 300 } : { layerName: prompt.slice(0, 32) || 'Node Output' },
    col++
  );
  connect(currentImageNode, 'image', outNode, 'image');

  return {
    id: `graph_ai_${Date.now()}`,
    name: prompt.slice(0, 40) || 'AI Built Workflow',
    description: `Generated from prompt: ${prompt}`,
    nodes,
    wires,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}
