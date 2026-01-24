import { GoogleGenerativeAI } from "@google/generative-ai";

// Debug logging - only logs in development
const DEBUG = process.env.NODE_ENV === "development";
const debug = DEBUG ? console.log.bind(console) : () => {};

// ============================================================================
// Types
// ============================================================================

export interface FlyerParams {
    listingType: "FOR SALE" | "FOR LEASE" | "SOLD" | "OPEN HOUSE" | "COMING SOON" | "PRICE REDUCTION";
    price?: string;
    originalPrice?: string;
    soldPrice?: string;
    soldOverAsking?: boolean;
    openHouseDate?: string;
    openHouseTime?: string;
    bedrooms?: number;
    bathrooms?: number;
    squareFeet?: number;
    propertyAddress?: string;
    description?: string;
    agentName: string;
    agentPhone: string;
    agentCompany?: string;
    propertyImages?: string[];
    agentPortrait?: string;
    colorScheme: "navy" | "black" | "green" | "burgundy" | "charcoal" | "purple" | "taupe" | "teal" | "custom";
    customHex?: string;
    style: "modern" | "luxury" | "minimalist" | "classic";
    aspectRatio: "1:1" | "9:16" | "16:9" | "4:5";
}

type GeminiTextPart = { text: string };
type GeminiInlineDataPart = { inlineData: { data: string; mimeType: string } };
type GeminiPart = GeminiTextPart | GeminiInlineDataPart;

interface ProcessedImage {
    data: string;
    mimeType: string;
}

// ============================================================================
// Image Processing Helpers
// ============================================================================

/**
 * Convert URL to base64 string
 */
async function urlToBase64(url: string): Promise<string> {
    try {
        debug(`urlToBase64: Fetching ${url}`);
        const response = await fetch(url);
        debug(`urlToBase64: Response status: ${response.status}`);

        if (!response.ok) {
            throw new Error(`Failed to fetch image: ${response.statusText}`);
        }

        const arrayBuffer = await response.arrayBuffer();
        debug(`urlToBase64: ArrayBuffer size: ${arrayBuffer.byteLength} bytes`);

        const buffer = Buffer.from(arrayBuffer);
        const base64 = buffer.toString("base64");
        debug(`urlToBase64: Base64 length: ${base64.length}`);

        return base64;
    } catch (error) {
        console.error("urlToBase64: Error converting URL to Base64:", error);
        return "";
    }
}

/**
 * Process an image string (URL or base64 data URL) into format for Gemini API
 */
async function processImageForGemini(
    imgData: string,
    label: string
): Promise<ProcessedImage | null> {
    let cleanBase64 = "";
    let mimeType = "image/jpeg";

    if (imgData.startsWith("http")) {
        debug(`${label}: Fetching from URL...`);
        cleanBase64 = await urlToBase64(imgData);
    } else {
        debug(`${label}: Processing data URL, length: ${imgData.length}`);

        if (imgData.startsWith("data:")) {
            const matches = imgData.match(/^data:([^;]+);base64,/);
            if (matches?.[1]) {
                mimeType = matches[1];
                debug(`${label}: Detected MIME type: ${mimeType}`);
            }
        }
        cleanBase64 = imgData.split(",").pop() || "";
    }

    if (!cleanBase64) {
        console.error(`${label}: EMPTY base64 data! Skipping.`);
        return null;
    }

    debug(`${label}: Processed successfully, data length: ${cleanBase64.length}`);
    return { data: cleanBase64, mimeType };
}

// ============================================================================
// Prompt Building
// ============================================================================

const COLOR_SCHEMES: Record<string, string> = {
    navy: "deep navy blue with white text and gold accents",
    black: "elegant black with white text and silver accents",
    green: "forest green with cream text and gold accents",
    burgundy: "rich burgundy with ivory text and gold accents",
    charcoal: "modern charcoal grey with white text and silver accents",
    purple: "regal royal purple with white text and gold accents",
    taupe: "warm brownish taupe earth tone with dark brown text",
    teal: "deep modern teal with white text and gold accents",
};

const STYLES: Record<string, string> = {
    modern: "clean modern layout, sans-serif fonts, lots of white space",
    luxury: "premium luxury design, elegant serif fonts, subtle gradients",
    minimalist: "minimalist layout, very clean, thin typography",
    classic: "classic professional real estate layout, balanced typography",
};

function getImageLayoutInstructions(imageCount: number): string {
    if (imageCount === 0) {
        return `
[LAYOUT: GENERIC STOCK]
No property images provided. Create a high-quality "Coming Soon" or generic real estate flyer style.
- Use generic, modern, abstract real estate background shapes or patterns.
- DO NOT halluncinate a specific house photo.
- Focus on typography and the text information.
- Center the Agent's information if provided.
`;
    }

    if (imageCount === 1) {
        return `
[LAYOUT: HERO FEATURE]
The user has provided EXACTLY 1 property photo.
- Use this single image as the main Hero background or central feature.
- Do NOT shrink the image unnecessarily.
- Do NOT duplicate the image to fill space.
- Overlay text stylishly or place text in a solid panel below/overlaying the image.
`;
    }

    if (imageCount === 2) {
        return `
[LAYOUT: SPLIT VIEW]
The user has provided EXACTLY 2 property photos.
- Layout: 50/50 Split (Horizontal Top/Bottom OR Vertical Left/Right).
- Top/Left: Image 1
- Bottom/Right: Image 2
- CRITICAL: Do NOT duplicate either image. Use each image exactly once.
- CRITICAL: Do NOT crop important features.
`;
    }

    if (imageCount === 3) {
        return `
[LAYOUT: TRIO GRID]
The user has provided EXACTLY 3 property photos.
- Image 1 (Hero): Takes up the top 50-60% of the flyer.
- Image 2 & 3: Placed side-by-side in the bottom section.
- CRITICAL: Use each image exactly once. Do not repeat images.
`;
    }

    return `
[LAYOUT: GALLERY GRID]
The user has provided ${imageCount} property photos.
- Image 1 (Hero): Large feature image (top 50%).
- Remaining images: Arrange in a neat grid or strip below the hero image.
- CRITICAL: Use each image exactly once. Do not repeat images.
`;
}

function getPriceBlock(params: FlyerParams): string {
    if (params.listingType === "PRICE REDUCTION" && params.originalPrice && params.price) {
        return `Show original price "$${params.originalPrice}" with a strikethrough, then new price "$${params.price}" larger below`;
    }

    if (params.listingType === "SOLD") {
        let block = params.soldPrice
            ? `Display the sold price "$${params.soldPrice}" prominently with "SOLD" label`
            : `Display "SOLD" prominently without showing a specific price`;

        if (params.soldOverAsking) {
            block += `. Include a prominent "SOLD OVER ASKING" badge or banner in an eye-catching accent color`;
        }
        return block;
    }

    return params.price ? `Display the price "$${params.price}" prominently` : "";
}

export function buildFlyerPrompt(params: FlyerParams): string {
    const colorInstruction = params.colorScheme === "custom" && params.customHex
        ? `custom color scheme matching hex code ${params.customHex} with complementary text color`
        : COLOR_SCHEMES[params.colorScheme] || COLOR_SCHEMES.navy;

    const imageCount = params.propertyImages?.length || 0;
    const priceBlock = getPriceBlock(params);
    const agentPortraitInstruction = params.agentPortrait
        ? "Agent portrait photo is provided - include in top-right corner or bottom section clearly."
        : "No agent photo provided.";

    return `
Design a professional real estate social media flyer.

PROPERTY IMAGES PROVIDED: ${imageCount}
${getImageLayoutInstructions(imageCount)}

AGENT INFORMATION:
${agentPortraitInstruction}
- Agent: "${params.agentName}"
${params.agentPhone ? `- Phone: "${params.agentPhone}"` : ""}
${params.agentCompany ? `- Company: "${params.agentCompany}"` : ""}

PROPERTY DETAILS:
- Listing Type: "${params.listingType}"
${priceBlock ? `- Price: ${priceBlock}` : ""}
${(params.bedrooms !== undefined && params.bathrooms !== undefined) ? `- "${params.bedrooms} Bedrooms / ${params.bathrooms} Bathrooms"` : ""}
${(params.bedrooms !== undefined && params.bathrooms === undefined) ? `- "${params.bedrooms} Bedrooms"` : ""}
${(params.bedrooms === undefined && params.bathrooms !== undefined) ? `- "${params.bathrooms} Bathrooms"` : ""}
${params.squareFeet ? `- "${params.squareFeet.toLocaleString()} sq ft"` : ""}
${params.description ? `- "${params.description}"` : ""}
${params.propertyAddress ? `- Address: "${params.propertyAddress}"` : ""}
${params.listingType === "OPEN HOUSE" && (params.openHouseDate || params.openHouseTime) ? `
OPEN HOUSE EVENT:
${params.openHouseDate ? `- Date: "${params.openHouseDate}" - Display prominently on the flyer` : ""}
${params.openHouseTime ? `- Time: "${params.openHouseTime}" - Display prominently on the flyer` : ""}
- Create a visually distinct section highlighting the open house date and time` : ""}

DESIGN RULES:
- Color scheme: ${colorInstruction}
- Style: ${STYLES[params.style]}
- Aspect Ratio: ${params.aspectRatio}
- Clean alignment and spacing
- All text must be crisp and legible
- Professional, marketing-ready social media design

CRITICAL RULES:
- All user-provided images must appear exactly as uploaded
- Preserve original aspect ratios
- Do NOT distort, crop, or modify user photos
- Simply integrate them into your layout
- Designate the first image as the Hero image.

Generate the final flyer image.
`.trim();
}

// ============================================================================
// Main Generation Function
// ============================================================================

export async function generateFlyerImage(
    params: FlyerParams
): Promise<{ base64: string; mimeType: string }> {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
        throw new Error("GEMINI_API_KEY is not set");
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
        model: "gemini-3-pro-image-preview",
    });

    const promptText = buildFlyerPrompt(params);
    const parts: GeminiPart[] = [{ text: promptText }];

    // Process property images
    if (params.propertyImages && params.propertyImages.length > 0) {
        debug(`Processing ${params.propertyImages.length} property images...`);

        const imageResults = await Promise.all(
            params.propertyImages.map((imgData, index) =>
                processImageForGemini(imgData, `Image ${index}`)
            )
        );

        // Add successfully processed images to parts
        for (const result of imageResults) {
            if (result) {
                parts.push({ inlineData: result });
            }
        }
    }

    // Process agent portrait
    if (params.agentPortrait) {
        const portraitResult = await processImageForGemini(
            params.agentPortrait,
            "Agent portrait"
        );
        if (portraitResult) {
            parts.push({ inlineData: portraitResult });
        }
    }

    try {
        debug("Calling Gemini API with images...");

        const result = await model.generateContent(parts);
        const response = result.response;
        const candidates = response.candidates;

        if (!candidates || candidates.length === 0) {
            throw new Error("No candidates returned");
        }

        const responseParts = candidates[0].content?.parts || [];
        const imagePart = responseParts.find(
            (p): p is { inlineData: { data: string; mimeType: string } } =>
                "inlineData" in p &&
                p.inlineData !== undefined &&
                typeof p.inlineData.mimeType === "string" &&
                p.inlineData.mimeType.startsWith("image/")
        );

        if (!imagePart?.inlineData?.data) {
            console.error("Gemini response:", JSON.stringify(response, null, 2));
            throw new Error("Gemini did not return an image. Ensure the model supports image generation.");
        }

        return {
            base64: imagePart.inlineData.data,
            mimeType: imagePart.inlineData.mimeType || "image/png",
        };
    } catch (error) {
        console.error("Gemini Generation Error:", error);
        throw error;
    }
}
