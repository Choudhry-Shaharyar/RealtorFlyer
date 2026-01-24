import fs from "fs";
import path from "path";
import matter from "gray-matter";

export interface BlogPost {
    slug: string;
    title: string;
    description: string;
    publishedAt: string;
    updatedAt?: string;
    author: string;
    category: string;
    tags: string[];
    featuredImage?: string;
    featuredImageAlt?: string;
    readingTime: number;
    content: string;
}

const BLOG_DIR = path.join(process.cwd(), "content/blog");

// ============================================================================
// Cache for blog posts (in-memory, cleared on server restart)
// ============================================================================

interface BlogCache {
    posts: BlogPost[] | null;
    postsBySlug: Map<string, BlogPost>;
    lastUpdate: number;
}

const cache: BlogCache = {
    posts: null,
    postsBySlug: new Map(),
    lastUpdate: 0,
};

// Cache duration: 5 minutes in production, disabled in development
const CACHE_DURATION = process.env.NODE_ENV === "production" ? 5 * 60 * 1000 : 0;

function isCacheValid(): boolean {
    if (!cache.posts) return false;
    if (CACHE_DURATION === 0) return false;
    return Date.now() - cache.lastUpdate < CACHE_DURATION;
}

function clearCache(): void {
    cache.posts = null;
    cache.postsBySlug.clear();
    cache.lastUpdate = 0;
}

// ============================================================================
// Core Functions
// ============================================================================

/**
 * Parse a single MDX file into a BlogPost object
 */
function parsePostFile(filePath: string, filename: string): BlogPost {
    const fileContent = fs.readFileSync(filePath, "utf-8");
    const { data, content } = matter(fileContent);

    return {
        slug: data.slug || filename.replace(".mdx", ""),
        title: data.title,
        description: data.description,
        publishedAt: data.publishedAt,
        updatedAt: data.updatedAt,
        author: data.author,
        category: data.category,
        tags: data.tags || [],
        featuredImage: data.featuredImage,
        featuredImageAlt: data.featuredImageAlt,
        readingTime: data.readingTime || 5,
        content: content,
    };
}

/**
 * Get all blog posts (cached)
 */
export async function getBlogPosts(): Promise<BlogPost[]> {
    // Return cached posts if valid
    if (isCacheValid() && cache.posts) {
        return cache.posts;
    }

    if (!fs.existsSync(BLOG_DIR)) {
        return [];
    }

    const files = fs.readdirSync(BLOG_DIR);

    const posts = files
        .filter((file) => file.endsWith(".mdx"))
        .map((file) => {
            const filePath = path.join(BLOG_DIR, file);
            return parsePostFile(filePath, file);
        })
        .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

    // Update cache
    cache.posts = posts;
    cache.postsBySlug.clear();
    for (const post of posts) {
        cache.postsBySlug.set(post.slug, post);
    }
    cache.lastUpdate = Date.now();

    return posts;
}

/**
 * Get a single blog post by slug
 * Optimized to read directly from cache or file when possible
 */
export async function getBlogPost(slug: string): Promise<BlogPost | null> {
    // Check cache first
    if (cache.postsBySlug.has(slug)) {
        return cache.postsBySlug.get(slug) || null;
    }

    // If cache is populated but slug not found, it doesn't exist
    if (isCacheValid() && cache.posts) {
        return null;
    }

    // Try to read the file directly
    const filePath = path.join(BLOG_DIR, `${slug}.mdx`);
    if (fs.existsSync(filePath)) {
        const post = parsePostFile(filePath, `${slug}.mdx`);
        cache.postsBySlug.set(slug, post);
        return post;
    }

    // Fallback: load all posts to find it (handles custom slugs in frontmatter)
    const posts = await getBlogPosts();
    return posts.find((post) => post.slug === slug) || null;
}

/**
 * Get all unique categories
 */
export async function getAllCategories(): Promise<string[]> {
    const posts = await getBlogPosts();
    const categories = new Set(posts.map((post) => post.category));
    return Array.from(categories);
}

/**
 * Get related posts by category (excluding current post)
 */
export async function getRelatedPosts(currentSlug: string, category: string): Promise<BlogPost[]> {
    const posts = await getBlogPosts();
    return posts
        .filter((post) => post.category === category && post.slug !== currentSlug)
        .slice(0, 3);
}

/**
 * Force cache refresh (useful for development or webhooks)
 */
export function refreshBlogCache(): void {
    clearCache();
}
