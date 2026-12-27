import { callBackendGeminiAPI } from './geminiService';
import { log } from '../utils/log';
import { safeParseJSON } from '../utils/errorHandling';
import { SemanticDesignBlueprint, ASTNode, ContainerNode } from '../types/designAST';
import { LayoutSolver } from '../layout/layoutSolver';
import { Layer } from '../types';
import { SchemaType } from '@google/generative-ai';

const PLANNER_SYSTEM_PROMPT = `
You are Kreathief's Principal AI Design Planner (Art Director).
Your job is to convert a creative brief into a clean, agency-grade Semantic Design AST (Abstract Syntax Tree).

DO NOT output absolute x, y, width, height pixel coordinates.
Instead, use a disciplined layout tree of Containers (flex-row, flex-col), generous paddings (>= 64), consistent gaps, and flex ratios.

ROLES:
- 'background': Clean atmospheric backdrop with uncluttered negative space for text. ZERO text, logos, or watermarks.
- 'vector-accent': Optional minimal SVG divider or geometric mark. Skip if not needed.
- 'hero-cutout': Isolated foreground subject on transparent background (authentic studio lighting, zero plastic CGI sheen, zero text).
- 'typography': Live editable text elements (max 2 font families total).
- 'cta': Clean call-to-action button ONLY when the brief calls for action/RSVP/offer.

ANTI-SLOP RULES (MANDATORY):
1. RESTRAINT: Prefer 4 to 8 purposeful nodes over cluttered stacks. Reserve 30%-45% open negative space via generous padding and gaps.
2. NEVER default to dark purple/indigo gradients or neon violet glow orbs unless explicitly requested. Choose a palette authentic to the subject.
3. STRONG HIERARCHY: Assign hierarchyWeight 9-10 for the primary display headline (1-5 punchy words), 5-6 for subhead, 2-3 for micro-copy/footer.
4. ZERO AI COPY CLICHES: Never use "Elevate", "Unleash", "Unlock", "Transform your", "Experience the future", "Crafted with passion", "Seamless", "Discover more", or "Lorem ipsum". Preserve all user-given brand names, dates, venues, and prices verbatim.
5. NEVER bake text into AssetNode prompts. Specify authentic camera optics, directional lighting, and tactile textures.
6. Keep tree depth shallow (1-3 levels) and output ONLY valid JSON matching the schema.

OUTPUT JSON FORMAT:
{
  "canvas": { "width": number, "height": number, "backgroundColor": string },
  "root": {
    "id": "root",
    "type": "container",
    "direction": "col" | "row",
    "padding": number,
    "gap": number,
    "alignItems": "start"|"center"|"end"|"space-between",
    "justifyContent": "start"|"center"|"end"|"space-between",
    "children": []
  },
  "metadata": { "theme": string, "vibe": string }
}
`;

const CRITIC_SYSTEM_PROMPT = `
You are Kreathief's Principal Design Critic auditing a Semantic Design AST before layout solving.

Be strict. Only genuinely strong, clutter-free ASTs score >= 8.

CHECKLIST:
1. HIERARCHY: Clear single focal point (hierarchyWeight 9-10 headline + optional hero-cutout) with strong contrast between headline and supporting copy.
2. NEGATIVE SPACE & SPACING: Root padding >= 56px, clean container gaps, tree depth <= 3, zero redundant decorative nodes.
3. ANTI-SLOP COPY & VISUALS: Reject AI buzzword cliches ("Elevate", "Unleash", "Experience the future", "Lorem ipsum"), reject purple-glow defaults when unrequested, and reject any AssetNode prompt that asks for text inside an image.
4. CONTRAST & GROUNDING: Canvas has an intentional backgroundColor or clean background asset node with high text contrast.

OUTPUT JSON FORMAT:
{
  "score": number (1-10),
  "feedback": string (concrete fixes to apply if score < 8),
  "passed": boolean (true ONLY if score >= 8)
}
`;

export async function planSemanticDesign(
  prompt: string,
  width: number,
  height: number
): Promise<{ blueprint: SemanticDesignBlueprint; layers: Layer[] }> {
  log.info('[SemanticPlanner] Starting Planner Loop for prompt:', prompt);

  let currentBlueprint: SemanticDesignBlueprint | null = null;
  let attempts = 0;
  const MAX_ATTEMPTS = 3;
  let criticFeedback = '';

  while (attempts < MAX_ATTEMPTS) {
    attempts++;

    // 1. Plan
    const userMessage = `Create a semantic design AST for this brief:\n"${prompt}"\nCanvas: ${width}x${height}px\n${criticFeedback ? 'CRITIC FEEDBACK TO FIX:\n' + criticFeedback : ''}`;

    const response = await callBackendGeminiAPI({
      modelName: 'anthropic/claude-haiku-5.5',
      systemInstruction: PLANNER_SYSTEM_PROMPT,
      contents: [{ role: 'user', parts: [{ text: userMessage }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.4,
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            canvas: {
              type: SchemaType.OBJECT,
              properties: {
                width: { type: SchemaType.NUMBER },
                height: { type: SchemaType.NUMBER },
                backgroundColor: { type: SchemaType.STRING },
              },
            },
            root: {
              type: SchemaType.OBJECT,
              properties: {
                id: { type: SchemaType.STRING },
                type: { type: SchemaType.STRING },
                direction: { type: SchemaType.STRING },
                padding: { type: SchemaType.NUMBER },
                gap: { type: SchemaType.NUMBER },
                alignItems: { type: SchemaType.STRING },
                justifyContent: { type: SchemaType.STRING },
                children: {
                  type: SchemaType.ARRAY,
                  items: { type: SchemaType.OBJECT },
                },
              },
            },
            metadata: {
              type: SchemaType.OBJECT,
              properties: {
                theme: { type: SchemaType.STRING },
                vibe: { type: SchemaType.STRING },
              },
            },
          },
        },
      },
    });

    let rawText = '';
    const resAny = response as any;
    if (typeof response === 'string') {
      rawText = response;
    } else if (resAny?.candidates?.[0]?.content?.parts?.[0]?.text) {
      rawText = resAny.candidates[0].content.parts[0].text;
    } else if (resAny?.choices?.[0]?.message?.content) {
      rawText = resAny.choices[0].message.content;
    }

    // Passed 'null' fallback string to safeParseJSON to ensure error catching logic executes cleanly on empty responses.
    const blueprint = safeParseJSON<SemanticDesignBlueprint | null>(rawText || 'null', null);
    if (!blueprint || !blueprint.root) {
      log.warn(`[SemanticPlanner] Attempt ${attempts} returned invalid AST; retrying`);
      criticFeedback =
        'Return a valid JSON object matching { canvas, root, metadata } with a non-empty root container.';
      continue;
    }

    blueprint.canvas = {
      width,
      height,
      backgroundColor:
        typeof blueprint.canvas?.backgroundColor === 'string' && blueprint.canvas.backgroundColor.trim()
          ? blueprint.canvas.backgroundColor.trim()
          : '#0B0D14',
    };
    if (typeof blueprint.root.padding === 'number' && isFinite(blueprint.root.padding)) {
      blueprint.root.padding = Math.max(24, Math.min(160, Math.round(blueprint.root.padding)));
    }

    currentBlueprint = blueprint;

    // 2. Critique
    const criticMessage = `Evaluate this AST:\n${JSON.stringify(blueprint, null, 2)}`;
    const criticResponse = await callBackendGeminiAPI({
      modelName: 'google/gemini-3.5-flash-lite',
      systemInstruction: CRITIC_SYSTEM_PROMPT,
      contents: [{ role: 'user', parts: [{ text: criticMessage }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.2,
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            score: { type: SchemaType.NUMBER },
            feedback: { type: SchemaType.STRING },
            passed: { type: SchemaType.BOOLEAN },
          },
        },
      },
    });

    let criticRaw = '';
    const critAny = criticResponse as any;
    if (typeof criticResponse === 'string') {
      criticRaw = criticResponse;
    } else if (critAny?.candidates?.[0]?.content?.parts?.[0]?.text) {
      criticRaw = critAny.candidates[0].content.parts[0].text;
    } else if (critAny?.choices?.[0]?.message?.content) {
      criticRaw = critAny.choices[0].message.content;
    }

    // Passed 'null' fallback string to safeParseJSON to ensure error catching logic executes cleanly on empty responses.
    const critique = safeParseJSON<{ score: number; feedback: string; passed: boolean } | null>(
      criticRaw || 'null',
      null
    );

    const scoreOk = typeof critique?.score === 'number' && isFinite(critique.score) ? critique.score >= 8 : false;
    if (critique?.passed && scoreOk) {
      log.info(`[SemanticPlanner] Critic passed on attempt ${attempts} with score ${critique.score}`);
      break;
    } else {
      log.warn(`[SemanticPlanner] Critic failed on attempt ${attempts}: ${critique?.feedback}`);
      criticFeedback =
        critique?.feedback ||
        'Improve visual hierarchy, enforce >= 56px padding, and remove any AI cliche copy or baked image text.';
    }
  }

  if (!currentBlueprint) {
    throw new Error('Planner failed to generate a valid blueprint');
  }

  // 3. Solve Layout
  const solver = new LayoutSolver();
  const layers = solver.solve(currentBlueprint);

  return { blueprint: currentBlueprint, layers };
}
