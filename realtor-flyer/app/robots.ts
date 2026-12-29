import { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
    const baseUrl = 'https://www.realtorflyer.ca'

    return {
        rules: [
            {
                userAgent: '*',
                allow: '/',
                disallow: ['/api/', '/dashboard/', '/projects/', '/profile/', '/billing/'],
            },
        ],
        sitemap: `${baseUrl}/sitemap.xml`,
    }
}
