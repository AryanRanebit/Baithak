/**
 * Focus-session data for the dashboard widgets.
 *
 * The pomodoro in a study room writes one room_sessions row per finished
 * focus block, so those rows are the only real activity signal v1 has.
 * Everything here is derived from them; no placeholder numbers.
 */
import { supabase } from '@/lib/supabase';

export type DayActivity = {
    /** yyyy-mm-dd in the viewer's own timezone */
    date: string;
    /** total focused minutes that day */
    minutes: number;
};

export type ActivitySummary = {
    /** one entry per day, oldest first, ending today */
    days: DayActivity[];
    todayMinutes: number;
    /** name of the room the most recent session belongs to, if any */
    lastRoomName: string | null;
};

type SessionRow = {
    focus_minutes: number;
    completed_at: string;
    room: { name: string } | { name: string }[] | null;
};

/** Local calendar day, so the grid lines up with the day the user had. */
export function dayKey(d: Date): string {
    const y = d.getFullYear();
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function roomName(room: SessionRow['room']): string | null {
    if (!room) return null;
    return Array.isArray(room) ? room[0]?.name ?? null : room.name;
}

export async function getActivity(days = 365): Promise<ActivitySummary> {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - (days - 1));

    const { data, error } = await supabase
        .from('room_sessions')
        .select('focus_minutes, completed_at, room:study_rooms(name)')
        .gte('completed_at', start.toISOString())
        .order('completed_at', { ascending: false });

    if (error) throw error;

    const perDay = new Map<string, number>();
    let lastRoomName: string | null = null;

    for (const row of (data ?? []) as SessionRow[]) {
        const key = dayKey(new Date(row.completed_at));
        perDay.set(key, (perDay.get(key) ?? 0) + row.focus_minutes);
        if (!lastRoomName) lastRoomName = roomName(row.room);
    }

    const out: DayActivity[] = [];
    for (let i = 0; i < days; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        const key = dayKey(d);
        out.push({ date: key, minutes: perDay.get(key) ?? 0 });
    }

    return {
        days: out,
        todayMinutes: perDay.get(dayKey(new Date())) ?? 0,
        lastRoomName,
    };
}

/** Five steps, roughly: nothing, under 25 min, under an hour, under two hours, more. */
export function intensityOf(minutes: number): 0 | 1 | 2 | 3 | 4 {
    if (minutes <= 0) return 0;
    if (minutes < 25) return 1;
    if (minutes < 60) return 2;
    if (minutes < 120) return 3;
    return 4;
}
