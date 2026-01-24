import { prisma } from "@/lib/db";
import { generateFlyerImage, FlyerParams } from "@/lib/gemini";
import { NextResponse } from "next/server";
import { uploadProjectImage } from "@/lib/supabase-storage";
import {
    authenticateAndGetUser,
    checkCredits,
    isErrorResponse,
    saveGeneratedImage,
    completeProjectAndDeductCredits,
} from "@/lib/api-helpers";

// Force dynamic to prevent build-time execution
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
    try {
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

        // 3. Parse request body
        const body = await request.json();
        const {
            listingType,
            price,
            originalPrice,
            soldPrice,
            soldOverAsking,
            openHouseDate,
            openHouseTime,
            bedrooms,
            bathrooms,
            squareFeet,
            description,
            agentName,
            agentPhone,
            agentCompany,
            agentPortrait,
            propertyImages,
            colorScheme,
            style,
            aspectRatio,
        } = body;

        // 4. Validate required fields
        if (!listingType || !agentName || !agentPhone) {
            return NextResponse.json(
                { error: "Missing required fields" },
                { status: 400 }
            );
        }

        // 5. Create project
        const project = await prisma.project.create({
            data: {
                userId: user.id,
                name: `${listingType}${price ? ` - $${price}` : ""}`,
                listingType,
                price: price || null,
                originalPrice: originalPrice || null,
                bedrooms: bedrooms ? parseInt(bedrooms) : 0,
                bathrooms: bathrooms ? parseFloat(bathrooms) : 0,
                squareFeet: squareFeet ? parseInt(squareFeet.replace(/,/g, "")) : null,
                description: description || null,
                propertyAddress: body.propertyAddress || null,
                agentName,
                agentPhone,
                agentCompany,
                colorScheme,
                style,
                aspectRatio,
                status: "generating",
            },
        });

        // 6. Save property images to storage and database
        if (propertyImages && Array.isArray(propertyImages) && propertyImages.length > 0) {
            await Promise.all(
                propertyImages.map(async (imgData: string, index: number) => {
                    const imageId = `${Date.now()}_${index}_${Math.random().toString(36).substring(2, 8)}`;
                    const imageUrl = await uploadProjectImage(imgData, project.id, imageId);
                    await prisma.projectImage.create({
                        data: {
                            projectId: project.id,
                            imageUrl: imageUrl,
                            uploadOrder: index,
                        }
                    });
                })
            );
        }

        // 7. Build flyer parameters
        const flyerParams: FlyerParams = {
            listingType: listingType as FlyerParams["listingType"],
            price: price || undefined,
            originalPrice: originalPrice || undefined,
            soldPrice: soldPrice || undefined,
            soldOverAsking: soldOverAsking || false,
            openHouseDate: openHouseDate || undefined,
            openHouseTime: openHouseTime || undefined,
            bedrooms: bedrooms ? parseInt(bedrooms) : undefined,
            bathrooms: bathrooms ? parseFloat(bathrooms) : undefined,
            squareFeet: squareFeet ? parseInt(squareFeet.replace(/,/g, "")) : undefined,
            description: description || undefined,
            propertyAddress: body.propertyAddress,
            agentName,
            agentPhone,
            agentCompany: agentCompany || undefined,
            agentPortrait: agentPortrait || undefined,
            propertyImages: propertyImages || undefined,
            colorScheme: colorScheme as FlyerParams["colorScheme"],
            customHex: body.customHex,
            style: style as FlyerParams["style"],
            aspectRatio: aspectRatio as FlyerParams["aspectRatio"],
        };

        // 8. Generate image with Gemini
        let imageResult;
        try {
            imageResult = await generateFlyerImage(flyerParams);
        } catch (genError) {
            await prisma.project.update({
                where: { id: project.id },
                data: { status: "failed" },
            });
            console.error("Gemini Generation Error", genError);
            throw new Error("Failed to generate image with AI");
        }

        // 9. Save generated image (handles storage upload with fallback)
        const { imageId } = await saveGeneratedImage(
            imageResult,
            user.id,
            project.id,
            flyerParams
        );

        // 10. Update project status and deduct credit
        await completeProjectAndDeductCredits(project.id, user.id);

        return NextResponse.json({
            success: true,
            projectId: project.id,
            imageId,
        });
    } catch (error) {
        console.error("Generation error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to generate flyer" },
            { status: 500 }
        );
    }
}
