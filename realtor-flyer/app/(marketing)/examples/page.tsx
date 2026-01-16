"use client"

import Image from "next/image"
import { useState } from "react"
import { X } from "lucide-react"

const examples = [
    {
        src: "/examples/flyer-1.jpg",
        alt: "Just Sold flyer - West Vancouver property",
        title: "Just Sold",
    },
    {
        src: "/examples/flyer-2.jpg",
        alt: "For Sale flyer - Caledon luxury home",
        title: "For Sale",
    },
    {
        src: "/examples/flyer-3.jpg",
        alt: "Open House flyer - Toronto condo",
        title: "Open House",
    },
]

export default function ExamplesPage() {
    const [selectedImage, setSelectedImage] = useState<string | null>(null)

    return (
        <>
            <section className="py-16 bg-gradient-to-b from-slate-50 to-white">
                <div className="container max-w-6xl">
                    <div className="text-center mb-12">
                        <h1 className="text-4xl md:text-5xl font-bold text-brand-navy mb-4">
                            Flyer Examples
                        </h1>
                        <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                            Browse our gallery of AI-generated real estate flyers created with RealtorFlyer.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {examples.map((example, index) => (
                            <div
                                key={index}
                                className="group relative overflow-hidden rounded-xl shadow-lg hover:shadow-2xl transition-all duration-300 cursor-pointer hover:scale-[1.02]"
                                onClick={() => setSelectedImage(example.src)}
                            >
                                <div className="aspect-square relative">
                                    <Image
                                        src={example.src}
                                        alt={example.alt}
                                        fill
                                        className="object-cover"
                                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                                    />
                                </div>
                                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-4">
                                    <h3 className="text-white font-semibold text-lg">{example.title}</h3>
                                    <p className="text-white/70 text-sm">Click to view fullscreen</p>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="mt-16 text-center">
                        <p className="text-muted-foreground mb-6">
                            Ready to create your own professional flyers?
                        </p>
                        <a
                            href="/login"
                            className="inline-flex items-center justify-center px-8 py-3 bg-brand-gold hover:bg-brand-gold-light text-brand-navy font-semibold rounded-lg transition-colors"
                        >
                            Start Creating Now
                        </a>
                    </div>
                </div>
            </section>

            {/* Fullscreen Lightbox */}
            {selectedImage && (
                <div
                    className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
                    onClick={() => setSelectedImage(null)}
                >
                    <button
                        className="absolute top-4 right-4 text-white hover:text-gray-300 transition-colors z-50"
                        onClick={() => setSelectedImage(null)}
                    >
                        <X className="h-8 w-8" />
                    </button>
                    <div className="relative max-w-4xl max-h-[90vh] w-full h-full">
                        <Image
                            src={selectedImage}
                            alt="Fullscreen flyer view"
                            fill
                            className="object-contain"
                            sizes="100vw"
                            priority
                        />
                    </div>
                </div>
            )}
        </>
    )
}
