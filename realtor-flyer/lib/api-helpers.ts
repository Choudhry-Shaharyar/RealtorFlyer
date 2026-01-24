import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { uploadGeneratedFlyer } from "@/lib/supabase-storage";

/**
 * User data returned from authentication
 */
export interface AuthenticatedUser {
    id: string;
    email: string;
    creditsRemaining: number;
    name: string | null;
    phone: string | null;
    companyName: string | null;
}

/**
 * Error response type
 */
export interface ApiError {
    error: string;
    status: number;
}

/**
 * Authenticate request and get user from database
 * Returns user data or error response
 */
export async function authenticateAndGetUser(
    options?: { select?: Record<string, boolean> }
): Promise<AuthenticatedUser | NextResponse> {
    const supabase = await createClient();
    const { data: { user: authUser } } = await supabase.auth.getUser();

    if (!authUser?.email) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const defaultSelect = {
        id: true,
        email: true,
        creditsRemaining: true,
        name: true,
        phone: true,
        companyName: true,
    };

    const user = await prisma.user.findUnique({
        where: { email: authUser.email },
        select: options?.select || defaultSelect,
    });

    if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return user as AuthenticatedUser;
}

/**
 * Check if user has enough credits
 * Returns error response if not enough credits, null otherwise
 */
export function checkCredits(user: AuthenticatedUser, required: number = 1): NextResponse | null {
    if (user.creditsRemaining < required) {
        return NextResponse.json(
            { error: "No credits remaining. Please upgrade your plan." },
            { status: 402 }
        );
    }
    return null;
}

/**
 * Check if response is a NextResponse (error)
 */
export function isErrorResponse(response: unknown): response is NextResponse {
    return response instanceof NextResponse;
}

/**
 * Result of saving a generated image
 */
export interface SaveImageResult {
    imageId: string;
    imageUrl?: string;
}

/**
 * Save generated image to storage and database, with fallback to base64 storage
 */
export async function saveGeneratedImage(
    imageResult: { base64: string; mimeType: string },
    userId: string,
    projectId: string,
    flyerParams: object
): Promise<SaveImageResult> {
    const generatedImageId = `gen_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    // Clean params for storage (remove base64 data)
    const cleanParams = {
        ...flyerParams,
        propertyImages: undefined,
        agentPortrait: undefined,
    };

    try {
        const imageUrl = await uploadGeneratedFlyer(
            imageResult.base64,
            userId,
            projectId,
            generatedImageId
        );

        // Save URL to database
        const generatedImage = await prisma.generatedImage.create({
            data: {
                userId,
                projectId,
                url: imageUrl,
                mimeType: imageResult.mimeType,
                prompt: JSON.stringify(cleanParams),
            },
        });

        return { imageId: generatedImage.id, imageUrl };
    } catch (uploadError) {
        console.error("Storage upload error:", uploadError);

        // Fallback: save base64 to database if storage fails
        const generatedImage = await prisma.generatedImage.create({
            data: {
                userId,
                projectId,
                imageData: imageResult.base64,
                mimeType: imageResult.mimeType,
                prompt: JSON.stringify(cleanParams),
            },
        });

        return { imageId: generatedImage.id };
    }
}

/**
 * Deduct credits from user account
 */
export async function deductCredits(userId: string, amount: number = 1): Promise<void> {
    await prisma.user.update({
        where: { id: userId },
        data: { creditsRemaining: { decrement: amount } },
    });
}

/**
 * Update project status and deduct credits in a transaction
 */
export async function completeProjectAndDeductCredits(
    projectId: string,
    userId: string,
    creditsToDeduct: number = 1
): Promise<void> {
    await prisma.$transaction([
        prisma.project.update({
            where: { id: projectId },
            data: { status: "completed" },
        }),
        prisma.user.update({
            where: { id: userId },
            data: { creditsRemaining: { decrement: creditsToDeduct } },
        }),
    ]);
}
