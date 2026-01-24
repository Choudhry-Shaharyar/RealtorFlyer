import { createAdminClient } from "@/lib/supabase/admin";
import { BUCKET_NAME, STORAGE_FOLDERS } from "@/lib/constants";

/**
 * Parsed base64 data URL result
 */
interface ParsedBase64 {
    base64: string;
    mimeType: string;
    extension: string;
}

/**
 * Upload options for configurable uploads
 */
interface UploadOptions {
    upsert?: boolean;
    cacheBust?: boolean;
}

/**
 * Extract mime type and extension from a base64 data URL
 */
function parseBase64DataUrl(dataUrl: string): ParsedBase64 {
    const matches = dataUrl.match(/^data:([^;]+);base64,(.+)$/);

    if (matches) {
        const mimeType = matches[1];
        const extension = mimeType.split("/")[1] || "png";
        return { base64: matches[2], mimeType, extension };
    }

    // If no header, assume it's raw base64 PNG
    return { base64: dataUrl, mimeType: "image/png", extension: "png" };
}

/**
 * Convert base64 string to Buffer
 */
function base64ToBuffer(base64: string): Buffer {
    return Buffer.from(base64, "base64");
}

/**
 * Generate a unique filename with timestamp
 */
function generateFilename(prefix: string, extension: string): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `${prefix}_${timestamp}_${random}.${extension}`;
}

/**
 * Core upload function - all other upload functions use this
 */
async function uploadToStorage(
    buffer: Buffer,
    fullPath: string,
    mimeType: string,
    options: UploadOptions = {}
): Promise<string> {
    const supabase = createAdminClient();

    const { data, error } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(fullPath, buffer, {
            contentType: mimeType,
            cacheControl: "3600",
            upsert: options.upsert ?? false,
        });

    if (error) {
        console.error("Storage upload error:", error);
        throw new Error(`Failed to upload image: ${error.message}`);
    }

    const { data: urlData } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(data.path);

    // Add cache buster if needed (useful for profile photos that get replaced)
    return options.cacheBust
        ? `${urlData.publicUrl}?t=${Date.now()}`
        : urlData.publicUrl;
}

/**
 * Upload a base64 image to Supabase Storage
 * @param base64Data - Base64 string (with or without data URL prefix)
 * @param folderPath - Path within the bucket (e.g., "generated/userId/projectId")
 * @param filename - Optional custom filename (auto-generated if not provided)
 * @param options - Upload options (upsert, cacheBust)
 * @returns Public URL of the uploaded image
 */
export async function uploadBase64Image(
    base64Data: string,
    folderPath: string,
    filename?: string,
    options: UploadOptions = {}
): Promise<string> {
    const { base64, mimeType, extension } = parseBase64DataUrl(base64Data);
    const buffer = base64ToBuffer(base64);
    const finalFilename = filename || generateFilename("img", extension);
    const fullPath = `${folderPath}/${finalFilename}`;

    return uploadToStorage(buffer, fullPath, mimeType, options);
}

/**
 * Upload a Buffer directly to Supabase Storage
 */
export async function uploadBufferImage(
    buffer: Buffer,
    folderPath: string,
    mimeType: string,
    filename?: string,
    options: UploadOptions = {}
): Promise<string> {
    const extension = mimeType.split("/")[1] || "png";
    const finalFilename = filename || generateFilename("img", extension);
    const fullPath = `${folderPath}/${finalFilename}`;

    return uploadToStorage(buffer, fullPath, mimeType, options);
}

/**
 * Delete an image from Supabase Storage
 */
export async function deleteImage(path: string): Promise<void> {
    const supabase = createAdminClient();

    const { error } = await supabase.storage
        .from(BUCKET_NAME)
        .remove([path]);

    if (error) {
        console.error("Storage delete error:", error);
        throw new Error(`Failed to delete image: ${error.message}`);
    }
}

/**
 * Get the public URL for an image path
 */
export function getPublicUrl(path: string): string {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    return `${supabaseUrl}/storage/v1/object/public/${BUCKET_NAME}/${path}`;
}

/**
 * Extract the storage path from a public URL
 */
export function extractPathFromUrl(url: string): string | null {
    const pattern = new RegExp(`/storage/v1/object/public/${BUCKET_NAME}/(.+)$`);
    const match = url.match(pattern);
    return match ? match[1] : null;
}

// ============================================================================
// Convenience functions for specific upload types
// ============================================================================

/**
 * Upload generated flyer image
 */
export async function uploadGeneratedFlyer(
    base64Data: string,
    userId: string,
    projectId: string,
    imageId: string
): Promise<string> {
    const { extension } = parseBase64DataUrl(base64Data);
    const filename = `${imageId}.${extension}`;
    const folderPath = `${STORAGE_FOLDERS.GENERATED}/${userId}/${projectId}`;
    return uploadBase64Image(base64Data, folderPath, filename);
}

/**
 * Upload project property image
 */
export async function uploadProjectImage(
    base64Data: string,
    projectId: string,
    imageId: string
): Promise<string> {
    const { extension } = parseBase64DataUrl(base64Data);
    const filename = `${imageId}.${extension}`;
    const folderPath = `${STORAGE_FOLDERS.PROJECTS}/${projectId}`;
    return uploadBase64Image(base64Data, folderPath, filename);
}

/**
 * Upload user portrait
 */
export async function uploadUserPortrait(
    base64Data: string,
    userId: string,
    portraitId: string
): Promise<string> {
    const { extension } = parseBase64DataUrl(base64Data);
    const filename = `${portraitId}.${extension}`;
    const folderPath = `${STORAGE_FOLDERS.PORTRAITS}/${userId}`;
    return uploadBase64Image(base64Data, folderPath, filename);
}

/**
 * Upload user profile photo (with upsert to allow replacement)
 */
export async function uploadProfilePhoto(
    base64Data: string,
    userId: string
): Promise<string> {
    const { extension } = parseBase64DataUrl(base64Data);
    const filename = `photo.${extension}`;
    const folderPath = `${STORAGE_FOLDERS.PROFILES}/${userId}`;
    return uploadBase64Image(base64Data, folderPath, filename, {
        upsert: true,
        cacheBust: true,
    });
}
