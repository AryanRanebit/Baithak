
import React, { useEffect, useRef, useState } from "react";
import {
    motion,
    useScroll,
    useTransform,
    useMotionValueEvent,
    useSpring,
    type MotionValue,
} from "framer-motion";
import {
    MessageCircle,
    Bell,
    Image as ImageIcon,
    MoreHorizontal,
    ArrowRight,
    ListTodo,
    Users,
    MousePointer2,
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { ModeToggle } from "@/components/mode-toggle";

// --- Utility Functions ---
function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

// --- Mock Shadcn Components ---
const Button = React.forwardRef<
    HTMLButtonElement,
    React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "outline" | "ghost"; size?: "sm" | "default" | "lg" }
>(({ className, variant = "default", size = "default", ...props }, ref) => {
    const variants = {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        outline: "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
        ghost: "hover:bg-accent hover:text-accent-foreground",
    };
    const sizes = {
        sm: "h-9 px-3",
        default: "h-10 px-4 py-2",
        lg: "h-11 px-8",
    };
    return (
        <button
            ref={ref}
            className={cn(
                "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
                variants[variant],
                sizes[size],
                className
            )}
            {...props}
        />
    );
});
Button.displayName = "Button";

const Card = React.forwardRef<
    HTMLDivElement,
    React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
    <div
        ref={ref}
        className={cn(
            "rounded-lg border bg-card text-card-foreground shadow-sm",
            className
        )}
        {...props}
    />
));
Card.displayName = "Card";

// --- Constants ---
const TOTAL_FRAMES = 163;
const SEQUENCE_PATH = "/sequence/ezgif-frame-"; // Expects 001.jpg suffix

// --- Canvas Component ---
const StickyCanvas = ({ scrollYProgress }: { scrollYProgress: MotionValue<number> }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [images, setImages] = useState<HTMLImageElement[]>([]);
    const [isLoaded, setIsLoaded] = useState(false);
    const imagesRef = useRef<HTMLImageElement[]>([]);
    const frameRef = useRef(0);

    // Preload images (smart loading - load first few immediately, then rest)
    // Preload images (smart loading - load first few immediately, then rest)
    useEffect(() => {
        let isMounted = true;

        const loadImages = async () => {
            if (!isMounted) return;

            const imgArray: HTMLImageElement[] = new Array(TOTAL_FRAMES).fill(null);
            imagesRef.current = imgArray;
            const BATCH_SIZE = 10;

            // Helper to load a single batch
            const loadBatch = async (startIndex: number) => {
                if (!isMounted) return;
                const endIndex = Math.min(startIndex + BATCH_SIZE, TOTAL_FRAMES + 1);

                const promises = [];
                for (let i = startIndex; i < endIndex; i++) {
                    promises.push(new Promise<void>((resolve) => {
                        const img = new Image();
                        img.src = `${SEQUENCE_PATH}${i.toString().padStart(3, "0")}.jpg`;
                        img.onload = () => {
                            if (isMounted) {
                                imgArray[i - 1] = img;
                                // Force update significantly less often or just once at the end?
                                // For smooth scrubbing we need them in state. 
                                // Let's update state only when we actually have a valid image to show or periodically
                            }
                            resolve();
                        };
                        img.onerror = () => resolve(); // validation
                    }));
                }

                await Promise.all(promises);

                if (isMounted) {
                    // Update state with currently loaded images
                    setImages([...imgArray]);
                    setIsLoaded(true); // Show content as soon as first batch is ready

                    if (endIndex <= TOTAL_FRAMES) {
                        // Schedule next batch with a clear yielding of main thread
                        setTimeout(() => loadBatch(endIndex), 50);
                    }
                }
            };

            // Start loading
            await loadBatch(1);
        };

        loadImages();

        return () => {
            isMounted = false;
        };
    }, []);

    // Draw the frame so it always fills the viewport ("cover", not "contain"):
    // matching the shorter side and cropping the overflow means no letterbox
    // bars at any window shape.
    const drawFrame = React.useCallback((index: number) => {
        const canvas = canvasRef.current;
        const imgs = imagesRef.current;
        if (!canvas || imgs.length === 0) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const clamped = Math.min(Math.max(Math.floor(index), 0), TOTAL_FRAMES - 1);
        const img = imgs[clamped];
        if (!img || !img.complete || !img.naturalWidth) return;

        frameRef.current = clamped;

        const w = canvas.width;
        const h = canvas.height;
        const imgRatio = img.naturalWidth / img.naturalHeight;
        const canvasRatio = w / h;

        let drawW: number;
        let drawH: number;
        let offsetX: number;
        let offsetY: number;

        if (canvasRatio > imgRatio) {
            // viewport is wider than the frame: fill the width, crop top and bottom
            drawW = w;
            drawH = w / imgRatio;
            offsetX = 0;
            offsetY = (h - drawH) / 2;
        } else {
            // viewport is taller than the frame: fill the height, crop the sides
            drawH = h;
            drawW = h * imgRatio;
            offsetX = (w - drawW) / 2;
            offsetY = 0;
        }

        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    }, []);

    // Frame Interpolation
    const frameIndex = useTransform(scrollYProgress, [0, 1], [0, TOTAL_FRAMES - 1]);
    const smoothFrame = useSpring(frameIndex, { stiffness: 200, damping: 30 }); // Smooth scrubbing

    useMotionValueEvent(smoothFrame, "change", (latest) => {
        drawFrame(latest);
    });

    // Paint the first frame as soon as images exist. Without this the canvas stays
    // empty until the user scrolls, so the page opens with no background at all.
    useEffect(() => {
        if (images.length > 0) drawFrame(frameRef.current);
    }, [images, drawFrame]);

    // Handle Resize: resizing a canvas clears it, so redraw the current frame.
    useEffect(() => {
        const handleResize = () => {
            if (canvasRef.current) {
                canvasRef.current.width = window.innerWidth;
                canvasRef.current.height = window.innerHeight;
                drawFrame(frameRef.current);
            }
        };
        handleResize();
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, [drawFrame]);

    return (
        <div className="sticky top-0 h-screen w-full overflow-hidden bg-black/5 -z-10">
            <canvas
                ref={canvasRef}
                className="absolute inset-0 h-full w-full object-contain"
                style={{ pointerEvents: "none" }}
            />
            {!isLoaded && (
                <div className="absolute inset-0 flex items-center justify-center bg-background text-muted-foreground">
                    Loading Sequence...
                </div>
            )}
        </div>
    );
};

// --- DOM Sections ---

// Section 1: Hero - The Chaos (0% - 30%)
// Chaotic elements, generated once at module load (keeps render pure)
const CHAOS_ELEMENTS = Array.from({ length: 12 }).map((_, i) => ({
        id: i,
        icon: [MessageCircle, Bell, ImageIcon, MoreHorizontal][i % 4],
        x: Math.random() * 80 - 40, // Random default position %
        y: Math.random() * 60 - 30,
        rotate: Math.random() * 40 - 20,
        delay: Math.random() * 0.5,
    }));

const HeroSection = ({ scrollYProgress }: { scrollYProgress: MotionValue<number> }) => {
    const opacity = useTransform(scrollYProgress, [0, 0.25], [1, 0]);
    const scale = useTransform(scrollYProgress, [0, 0.25], [1, 1.35]);
    const y = useTransform(scrollYProgress, [0, 0.25], [0, -80]);
    const navigate = useNavigate();

    const scrollToStory = () => {
        window.scrollTo({ top: Math.round(window.innerHeight * 0.9), behavior: "smooth" });
    };

    return (
        <motion.section
            style={{ opacity, scale, y }}
            className="absolute top-0 left-0 flex h-screen w-full items-center justify-center overflow-hidden"
        >
            {/* The chaos, kept as dim ambient texture behind the copy */}
            <div aria-hidden className="pointer-events-none absolute inset-0 z-0 opacity-25 dark:opacity-35" style={{ clipPath: "inset(96px 0px 0px 0px)" }}>
                {CHAOS_ELEMENTS.map((el) => (
                    <ChaosCard
                        key={el.id}
                        data={el}
                        scrollYProgress={scrollYProgress}
                    />
                ))}
            </div>

            {/* Scrim: guarantees the headline sits on a clean patch at any viewport */}
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-10"
                style={{
                    background:
                        "radial-gradient(ellipse 72% 58% at 50% 45%, hsl(var(--background)) 0%, hsl(var(--background) / 0.92) 40%, transparent 76%)",
                }}
            />

            <div className="relative z-20 mx-auto flex w-full max-w-3xl flex-col items-center px-6 text-center">
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6 }}
                    className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium tracking-wide text-emerald-600 dark:text-emerald-400"
                >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Baithak · a collaborative study hub
                </motion.div>

                <motion.h1
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.8 }}
                    className="text-6xl md:text-8xl font-black tracking-tighter text-slate-900 dark:text-slate-50 drop-shadow-sm"
                >
                    Distracted?
                </motion.h1>

                <motion.p
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, delay: 0.1 }}
                    className="mt-4 max-w-xl text-lg md:text-2xl font-light text-slate-700 dark:text-slate-300"
                >
                    Study together, not alone. One vault for your notes, one room for your focus,
                    and people working beside you.
                </motion.p>

                <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, delay: 0.2 }}
                    className="mt-8 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row"
                >
                    <Button
                        size="lg"
                        onClick={() => navigate("/auth")}
                        className="w-full rounded-full bg-emerald-500 px-7 text-base font-semibold text-neutral-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 sm:w-auto"
                    >
                        Start studying
                        <ArrowRight size={16} className="ml-2" />
                    </Button>
                    <button
                        type="button"
                        onClick={scrollToStory}
                        className="w-full rounded-full px-5 py-3 text-sm font-medium text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline dark:text-slate-300 dark:hover:text-slate-50 sm:w-auto"
                    >
                        See how it works
                    </button>
                </motion.div>
            </div>
        </motion.section>
    );
};

const ChaosCard = ({ data, scrollYProgress }: { data: (typeof CHAOS_ELEMENTS)[number], scrollYProgress: MotionValue<number> }) => {
    // Unique transformation for each card to create "explosion" effect
    const x = useTransform(scrollYProgress, [0, 0.2], [`${data.x}vw`, `${data.x * 5}vw`]);
    const y = useTransform(scrollYProgress, [0, 0.2], [`${data.y}vh`, `${data.y * 5}vh`]);
    const rotate = useTransform(scrollYProgress, [0, 0.2], [data.rotate, data.rotate * 3]);

    return (
        <motion.div
            style={{ x, y, rotate }}
            className="absolute rounded-xl border border-white/20 bg-white/10 backdrop-blur-md p-4 shadow-xl will-change-transform"
        >
            <data.icon className="h-8 w-8 text-primary/80" />
            <div className="mt-2 h-2 w-24 rounded-full bg-white/20" />
            <div className="mt-1 h-2 w-16 rounded-full bg-white/10" />
        </motion.div>
    )
}


// Section 2: Mid - The Knowledge Timeline (30% - 65%)
const TimelineSection = ({ scrollYProgress }: { scrollYProgress: MotionValue<number> }) => {
    // Visible range extended: 35% to 70% (was 55%)
    const opacity = useTransform(scrollYProgress, [0.25, 0.35, 0.70, 0.80], [0, 1, 1, 0]);
    const scale = useTransform(scrollYProgress, [0.25, 0.45], [0.8, 1]);

    // Timeline Drawing
    const drawProgress = useTransform(scrollYProgress, [0.35, 0.65], [0, 1]);

    const steps = [
        { title: "StudyRooms", icon: Users, desc: "Sync with friends in real-time" },
        { title: "Shared To-Do List", icon: ListTodo, desc: "Track progress together" },
        { title: "Discussion Threads", icon: MessageCircle, desc: "Doubts solved by peers" },
    ];

    return (
        <motion.section
            style={{ opacity, scale }}
            className="absolute top-[35%] left-0 flex h-auto w-full flex-col items-center justify-center p-8 pointer-events-none"
        >
            <div className="max-w-4xl w-full">
                <h2 className="text-4xl font-bold text-slate-900 mb-12 text-center drop-shadow-sm">
                    The Journey to Clarity
                </h2>

                <div className="relative flex flex-col md:flex-row justify-between items-center w-full">
                    {/* Connecting Line */}
                    <svg className="absolute top-[2.25rem] left-0 w-full h-[2px] hidden md:block overflow-visible">
                        <motion.line
                            x1="0%"
                            y1="0"
                            x2="100%"
                            y2="0"
                            stroke="currentColor"
                            strokeWidth="2"
                            className="text-primary/30"
                            strokeDasharray="1 1"
                        />
                        <motion.line
                            x1="0%"
                            y1="0"
                            x2="100%"
                            y2="0"
                            stroke="currentColor"
                            strokeWidth="2"
                            className="text-primary"
                            initial={{ pathLength: 0 }}
                            style={{ pathLength: drawProgress }}
                        />
                    </svg>

                    {steps.map((step, i) => (
                        <TimelineNode
                            key={i}
                            step={step}
                            rangeStart={0.35 + (i * 0.08)}
                            scrollYProgress={scrollYProgress}
                        />
                    ))}
                </div>
            </div>
        </motion.section>
    );
};

const TimelineNode = ({ step, rangeStart, scrollYProgress }: { step: { title: string; desc: string; icon: React.ElementType }; rangeStart: number; scrollYProgress: MotionValue<number> }) => {
    // Pop up animation for each node
    const scale = useTransform(scrollYProgress, [rangeStart, rangeStart + 0.05], [0.5, 1]);
    const opacity = useTransform(scrollYProgress, [rangeStart, rangeStart + 0.05], [0, 1]);
    const y = useTransform(scrollYProgress, [rangeStart, rangeStart + 0.05], [50, 0]);

    return (
        <motion.div
            style={{ scale, opacity, y }}
            className="flex flex-col items-center text-center z-10 bg-background backdrop-blur-md p-6 rounded-2xl border border-border/50 shadow-xl md:w-1/3 mx-2"
        >
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary shadow-inner ring-4 ring-background">
                <step.icon size={32} />
            </div>
            <h3 className="text-xl font-bold text-foreground">{step.title}</h3>
            <p className="text-foreground/80 text-sm mt-2 font-medium">{step.desc}</p>
        </motion.div>
    )
}


// Section 3: Bottom - Live Workspace (70% - 100%)
const WorkspaceSection = ({ scrollYProgress }: { scrollYProgress: MotionValue<number> }) => {
    // Delayed start to accommodate longer timeline (starts at 0.75 instead of 0.65)
    const opacity = useTransform(scrollYProgress, [0.75, 0.85], [0, 1]);
    const y = useTransform(scrollYProgress, [0.75, 0.95], ["50%", "0%"]);
    const scale = useTransform(scrollYProgress, [0.75, 0.95], [0.9, 1]);

    const navigate = useNavigate();

    return (
        <motion.section
            style={{ opacity, y, scale }}
            className="absolute inset-0 flex flex-col items-center justify-center p-4"
        >
            <motion.div
                className="relative w-full max-w-5xl aspect-video md:h-[60vh] max-h-[calc(100vh-260px)] bg-background rounded-xl border shadow-2xl overflow-hidden"
                animate={{
                    y: [0, -10, 0],
                }}
                transition={{
                    duration: 6,
                    repeat: Infinity,
                    ease: "easeInOut"
                }}
            >
                {/* Dots Pattern Background */}
                <div
                    className="absolute inset-0 opacity-[0.4]"
                    style={{
                        backgroundImage: "radial-gradient(#94a3b8 1px, transparent 1px)",
                        backgroundSize: "24px 24px"
                    }}
                />

                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        transition={{ duration: 1, delay: 0.5 }}
                        className="text-center z-20 bg-background/80 p-6 rounded-xl border backdrop-blur flex flex-col items-center"
                    >
                        <h2 className="text-4xl md:text-5xl font-bold tracking-tight mb-2 text-slate-900 dark:text-slate-100">Enter</h2>
                        <img src="/logos/logo-black.svg" alt="Baithak" className="h-16 md:h-20 w-auto mt-2 block dark:hidden" />
                        <img src="/logos/logo-white.svg" alt="Baithak" className="h-16 md:h-20 w-auto mt-2 hidden dark:block" />
                    </motion.div>
                </div>

                {/* Animated Cursors - Simulation of collaboration */}
                <Cursor
                    color="#ef4444"
                    label="Alex"
                    path={[{ x: 10, y: 10 }, { x: 40, y: 30 }, { x: 30, y: 60 }]}
                    delay={0}
                />
                <Cursor
                    color="#3b82f6"
                    label="Sarah"
                    path={[{ x: 80, y: 80 }, { x: 60, y: 40 }, { x: 50, y: 50 }]}
                    delay={1}
                />

                {/* Drawing a path */}
                <svg className="absolute inset-0 w-full h-full z-10 pointer-events-none opacity-50">
                    <motion.path
                        d="M 100 100 Q 400 50 600 300 T 900 300"
                        stroke="#ef4444"
                        strokeWidth="4"
                        fill="transparent"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: [0, 1] }}
                        transition={{
                            duration: 3,
                            ease: "easeInOut",
                            repeat: Infinity,
                            repeatType: "reverse",
                            repeatDelay: 1
                        }}
                    />
                </svg>
            </motion.div>

            {/* CTA Section - Directly below whiteboard */}
            <motion.div
                className="mt-8 shrink-0 text-center"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8 }}
            >
                <h3 className="text-2xl font-bold mb-4 text-slate-900">Ready to start?</h3>
                <Button
                    size="lg"
                    className="rounded-full px-8 gap-2"
                    onClick={() => navigate('/auth')}
                >
                    Log in <ArrowRight size={16} />
                </Button>
            </motion.div>
        </motion.section>
    );
};

const Cursor = ({ color, label, path, delay }: { color: string; label: string; path: { x: number; y: number }[]; delay: number }) => {
    return (
        <motion.div
            className="absolute z-30 flex items-center gap-2"
            initial={{
                left: `${path[0].x}%`,
                top: `${path[0].y}%`,
            }}
            animate={{
                left: path.map((p) => `${p.x}%`),
                top: path.map((p) => `${p.y}%`),
            }}
            transition={{
                duration: 6,
                repeat: Infinity,
                repeatType: "mirror",
                delay: delay,
                ease: "easeInOut"
            }}
        >
            <div className="relative">
                <MousePointer2
                    className="h-6 w-6"
                    style={{ color: color, fill: color }}
                />
                <span
                    className="absolute left-4 top-4 rounded px-2 py-0.5 text-xs font-bold text-white shadow-md whitespace-nowrap"
                    style={{ backgroundColor: color }}
                >
                    {label}
                </span>
            </div>
        </motion.div>
    )
}

import { useNavigate } from "react-router-dom";

// --- Main Page Component ---
export default function LandingPage() {
    const containerRef = useRef<HTMLDivElement>(null);
    const { scrollYProgress } = useScroll({
        target: containerRef,
        offset: ["start start", "end end"],
    });



    return (
        <div
            ref={containerRef}
            className="relative min-h-screen bg-background font-sans text-foreground selection:bg-primary/20"
        >
            {/* Scroll Spacer */}
            <div className="relative h-[400vh]">
                {/* Sticky Global Layers */}
                <div className="sticky top-0 h-screen w-full overflow-hidden">

                    {/* 1. Canvas Layer */}
                    <StickyCanvas scrollYProgress={scrollYProgress} />

                    {/* 2. Overlay Gradients (optional visual polish) */}
                    <div className="absolute inset-0 bg-gradient-to-b from-background/0 via-background/0 to-background/20 pointer-events-none" />

                    {/* 3. Global Navbar Mock */}
                    <header className="absolute top-0 w-full p-6 flex justify-between items-center z-50">
                        <div className="rounded-2xl bg-background/80 px-3 py-2 shadow-sm backdrop-blur">
                            <img
                                src="/logos/logo-black.svg"
                                alt="Baithak"
                                className="h-9 w-auto block dark:hidden"
                            />
                            <img
                                src="/logos/logo-white.svg"
                                alt="Baithak"
                                className="h-9 w-auto hidden dark:block"
                            />
                        </div>
                        <div className="relative z-50">
                            <ModeToggle />
                        </div>
                    </header>

                    {/* 4. DOM Animation Layers Over Canvas */}
                    <HeroSection scrollYProgress={scrollYProgress} />
                    <TimelineSection scrollYProgress={scrollYProgress} />
                    <WorkspaceSection scrollYProgress={scrollYProgress} />
                </div>
            </div>


        </div>
    );
}
