import { prisma } from "@/lib/db";
import { generateFlyerImage, FlyerParams } from "@/lib/gemini";
import { NextResponse } from "next/server";
import {
    authenticateAndGetUser,
    checkCredits,
    isErrorResponse,
    saveGeneratedImage,
    deductCredits,
} from "@/lib/api-helpers";

// Force dynamic to prevent build-time execution
export const dynamic = 'force-dynamic';

interface RegenerateRequestBody {
    listingType?: string;
    price?: string;
    originalPrice?: string;
    soldPrice?: string;
    soldOverAsking?: boolean;
    openHouseDate?: string;
    openHouseTime?: string;
    bedrooms?: string;
    bathrooms?: string;
    squareFeet?: string;
    description?: string;
    propertyAddress?: string;
    agentName?: string;
    agentPhone?: string;
    agentCompany?: string;
    agentPortrait?: string;
    propertyImages?: string[];
    colorScheme?: string;
    style?: string;
    aspectRatio?: string;
}

export async function POST(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        // 1. Authenticate and get user
        const userOrError = await authenticateAndGetUser();
        if (isErrorResponse(userOrError)) {
            return userOrError;
        }
        const user = userOrError;

        // 2. Check credits
        const creditError = checkCredits(user);
        if (creditError) {
            return creditError;
        }

        // 3. Get project and verify ownership
        const project = await prisma.project.findUnique({
            where: { id },
            include: {
                projectImages: {
                    orderBy: { uploadOrder: "asc" },
                },
            },
        });

        if (!project || project.userId !== user.id) {
            return NextResponse.json({ error: "Project not found" }, { status: 404 });
        }

        // 4. Parse optional request body
        let body: RegenerateRequestBody = {};
        try {
            const text = await request.text();
            if (text) {
                body = JSON.parse(text);
            }
        } catch {
            // No body provided, use project defaults
        }

        // 5. Get existing property images from database
        const existingPropertyImages = project.projectImages.map(img => img.imageUrl);

        // 6. Build flyer parameters (prefer body values over project defaults)
        const flyerParams: FlyerParams = {
            listingType: (body.listingType || project.listingType) as FlyerParams["listingType"],
            price: body.price || project.price || "0",
            originalPrice: body.originalPrice || project.originalPrice || undefined,
            soldPrice: body.soldPrice || undefined,
            soldOverAsking: body.soldOverAsking || false,
            openHouseDate: body.openHouseDate || undefined,
            openHouseTime: body.openHouseTime || undefined,
            bedrooms: body.bedrooms ? parseInt(body.bedrooms) : project.bedrooms,
            bathrooms: body.bathrooms ? parseFloat(body.bathrooms) : project.bathrooms,
            squareFeet: body.squareFeet ? parseInt(body.squareFeet.replace(/,/g, "")) : (project.squareFeet || undefined),
            description: body.description !== undefined ? body.description : (project.description || undefined),
            propertyAddress: body.propertyAddress !== undefined ? body.propertyAddress : (project.propertyAddress || undefined),
            agentName: body.agentName || project.agentName || user.name || "Agent",
            agentPhone: body.agentPhone || project.agentPhone || user.phone || "",
            agentCompany: body.agentCompany !== undefined ? body.agentCompany : (project.agentCompany || user.companyName || undefined),
            agentPortrait: body.agentPortrait || undefined,
            propertyImages: body.propertyImages && body.propertyImages.length > 0
                ? body.propertyImages
                : (existingPropertyImages.length > 0 ? existingPropertyImages : undefined),
            colorScheme: (body.colorScheme || project.colorScheme) as FlyerParams["colorScheme"],
            style: (body.style || project.style) as FlyerParams["style"],
            aspectRatio: (body.aspectRatio || project.aspectRatio) as FlyerParams["aspectRatio"],
        };

        // 7. Update project with new values if body provided
        if (Object.keys(body).length > 0) {
            await prisma.project.update({
                where: { id },
                data: {
                    listingType: flyerParams.listingType,
                    price: flyerParams.price,
                    originalPrice: flyerParams.originalPrice,
                    bedrooms: flyerParams.bedrooms,
                    bathrooms: flyerParams.bathrooms,
                    squareFeet: flyerParams.squareFeet,
                    description: flyerParams.description,
                    propertyAddress: flyerParams.propertyAddress,
                    agentName: flyerParams.agentName,
                    agentPhone: flyerParams.agentPhone,
                    agentCompany: flyerParams.agentCompany,
                    colorScheme: flyerParams.colorScheme,
                    style: flyerParams.style,
                    aspectRatio: flyerParams.aspectRatio,
                },
            });
        }

        // 8. Generate image with Gemini
        const imageResult = await generateFlyerImage(flyerParams);

        // 9. Save generated image (handles storage upload with fallback)
        const { imageId } = await saveGeneratedImage(
            imageResult,
            user.id,
            project.id,
            flyerParams
        );

        // 10. Deduct credit
        await deductCredits(user.id);

        return NextResponse.json({
            success: true,
            imageId,
        });
    } catch (error) {
        console.error("Regeneration error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to regenerate" },
            { status: 500 }
        );
    }
}
