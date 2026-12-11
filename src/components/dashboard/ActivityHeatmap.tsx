import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Calendar } from "lucide-react";
import { getActivity, intensityOf, type DayActivity } from "@/lib/activity";

const intensityColors: Record<number, string> = {
    0: "bg-neutral-200 dark:bg-neutral-900", // Empty
    1: "bg-emerald-200 dark:bg-emerald-900",
    2: "bg-emerald-400 dark:bg-emerald-700",
    3: "bg-emerald-500 dark:bg-emerald-500", // Medium Green
    4: "bg-emerald-700 dark:bg-emerald-300",
};

export function ActivityHeatmap() {
    const [days, setDays] = useState<DayActivity[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        getActivity(365)
            .then((summary) => {
                if (!cancelled) setDays(summary.days);
            })
            .catch((err) => {
                if (!cancelled) setError(err instanceof Error ? err.message : "Could not load activity.");
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => { cancelled = true; };
    }, []);

    const totalMinutes = days.reduce((sum, day) => sum + day.minutes, 0);
    const activeDays = days.filter((day) => day.minutes > 0).length;

    return (
        <div className="w-full h-full flex flex-col gap-4">
            <div className="flex items-center gap-2">
                <h3 className="text-lg font-semibold flex items-center gap-2 text-neutral-800 dark:text-neutral-200">
                    <Calendar className="h-5 w-5" />
                    Activity
                </h3>
                {!loading && !error && (
                    <span className="text-xs text-muted-foreground">
                        {activeDays === 0
                            ? "no focus sessions yet"
                            : `${Math.round(totalMinutes / 60)}h focused over ${activeDays} day${activeDays === 1 ? "" : "s"}`}
                    </span>
                )}
            </div>

            {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
            {loading && <p className="text-sm text-neutral-500">Loading activity...</p>}

            {!loading && !error && (
                <div className="flex-1 w-full overflow-x-auto pb-2 scrollbar-hide">
                    <div className="flex gap-1 min-w-max">
                        <div className="grid grid-rows-7 grid-flow-col gap-1">
                            {days.map((day) => {
                                const level = intensityOf(day.minutes);
                                return (
                                    <div
                                        key={day.date}
                                        className={cn(
                                            "w-3 h-3 md:w-4 md:h-4 rounded-[2px] transition-colors",
                                            intensityColors[level] || intensityColors[0]
                                        )}
                                        title={`${day.date}: ${day.minutes > 0 ? `${day.minutes} min focused` : "No activity"}`}
                                    />
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
                <span>Less</span>
                <div className={`w-3 h-3 rounded-[2px] ${intensityColors[0]}`} />
                <div className={`w-3 h-3 rounded-[2px] ${intensityColors[2]}`} />
                <div className={`w-3 h-3 rounded-[2px] ${intensityColors[4]}`} />
                <span>More</span>
            </div>
        </div>
    );
}
