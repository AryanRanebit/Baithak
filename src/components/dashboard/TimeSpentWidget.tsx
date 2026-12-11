import { useEffect, useState } from "react";
import { getActivity, type DayActivity } from "@/lib/activity";

interface TimeSpentWidgetProps {
    subjectName?: string;
}

export function TimeSpentWidget({ subjectName }: TimeSpentWidgetProps) {
    const [week, setWeek] = useState<DayActivity[]>([]);
    const [todayMinutes, setTodayMinutes] = useState(0);
    const [lastRoomName, setLastRoomName] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        getActivity(7)
            .then((summary) => {
                if (cancelled) return;
                setWeek(summary.days);
                setTodayMinutes(summary.todayMinutes);
                setLastRoomName(summary.lastRoomName);
            })
            .catch((err) => {
                if (!cancelled) setError(err instanceof Error ? err.message : "Could not load focus time.");
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => { cancelled = true; };
    }, []);

    const peak = Math.max(...week.map((day) => day.minutes), 1);
    const label = lastRoomName || subjectName;

    return (
        <div className="h-full flex flex-col justify-between p-6 rounded-3xl bg-white dark:bg-black border border-neutral-200 dark:border-white/10 relative overflow-hidden group">
            <div className="z-10 flex flex-col gap-1">
                <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                    Time Spent Today
                </h3>
                <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-5xl font-bold tracking-tighter text-foreground">
                        {loading ? "-" : todayMinutes}
                    </span>
                    <span className="text-xl text-muted-foreground font-medium">
                        mins
                    </span>
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                    {error
                        ? "focus time unavailable"
                        : todayMinutes > 0 && label
                            ? <>studying <span className="text-foreground font-semibold">{label}</span></>
                            : todayMinutes > 0
                                ? "of focus sessions"
                                : "no focus session yet today"}
                </p>
            </div>

            <div className="z-10 mt-4">
                <div className="flex items-end gap-1 h-12 w-full" aria-label="Focus minutes over the last seven days">
                    {week.map((day) => (
                        <div
                            key={day.date}
                            className="flex-1 bg-neutral-100 dark:bg-neutral-800 rounded-t-sm relative overflow-hidden h-full"
                            title={`${day.date}: ${day.minutes} min`}
                        >
                            {day.minutes > 0 && (
                                <div
                                    className="absolute bottom-0 w-full bg-orange-500"
                                    style={{ height: `${Math.max(8, Math.round((day.minutes / peak) * 100))}%` }}
                                />
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
