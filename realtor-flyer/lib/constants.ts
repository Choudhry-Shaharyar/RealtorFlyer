/**
 * Shared constants used across the application
 */

// File upload constraints
export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type AllowedImageType = typeof ALLOWED_IMAGE_TYPES[number];

// Supabase storage
export const BUCKET_NAME = "realtor-flyer-assets";

// Storage folder paths
export const STORAGE_FOLDERS = {
    GENERATED: "generated",
    PROJECTS: "projects",
    PORTRAITS: "portraits",
    PROFILES: "profiles",
    UPLOADS: "uploads",
} as const;

// Dropzone accept configuration
export const DROPZONE_ACCEPT = {
    'image/jpeg': [],
    'image/png': [],
    'image/webp': []
} as const;
