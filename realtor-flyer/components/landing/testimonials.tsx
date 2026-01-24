import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"

interface Testimonial {
    initials: string;
    name: string;
    company: string;
    quote: string;
}

const TESTIMONIALS: Testimonial[] = [
    {
        initials: "SM",
        name: "Sarah M.",
        company: "Reaktor",
        quote: "I used to spend 2 hours making social posts. Now it takes 2 minutes. Game changer!",
    },
    {
        initials: "MT",
        name: "Marcus T.",
        company: "Realtor",
        quote: "Sold a $1.2M home from an Instagram post made with RealtorFlyer. Best $19 I spend.",
    },
    {
        initials: "JL",
        name: "Jennifer L.",
        company: "Broker",
        quote: "My listings look more professional than agents with full marketing teams.",
    },
    {
        initials: "DK",
        name: "Saira",
        company: "Century 21",
        quote: "Finally, something that actually understands real estate marketing.",
    },
];

function TestimonialCard({ initials, name, company, quote }: Testimonial) {
    return (
        <Card className="bg-slate-50 border-none shadow-sm">
            <CardHeader className="flex flex-row items-center gap-4 pb-4">
                <Avatar>
                    <AvatarFallback>{initials}</AvatarFallback>
                </Avatar>
                <div className="flex flex-col">
                    <span className="font-semibold text-sm">{name}</span>
                    <span className="text-xs text-muted-foreground">{company}</span>
                </div>
            </CardHeader>
            <CardContent>
                <p className="text-sm text-brand-navy/80">"{quote}"</p>
            </CardContent>
        </Card>
    );
}

export function Testimonials() {
    return (
        <section className="py-20 bg-background">
            <div className="container">
                <h2 className="text-3xl font-bold text-center text-brand-navy mb-12">
                    Loved by Real Estate Professionals
                </h2>
                <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {TESTIMONIALS.map((testimonial) => (
                        <TestimonialCard key={testimonial.name} {...testimonial} />
                    ))}
                </div>
            </div>
        </section>
    );
}
