import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Play, Pause, RotateCcw, SkipForward } from 'lucide-react';
import {
    logFocusSession,
    phaseSeconds,
    remainingSeconds,
    updateTimer,
    type Phase,
    type Room,
} from '@/lib/rooms';

interface PomodoroTimerProps {
    room: Room;
    userId: string;
    onRoomChange: (room: Room) => void;
    onFocusLogged: () => void;
}

function format(sec: number) {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
}

export default function PomodoroTimer({ room, userId, onRoomChange, onFocusLogged }: PomodoroTimerProps) {
    // `now` is the only thing that ticks; the remaining time is derived from the saved timestamps
    const [now, setNow] = useState(() => Date.now());
    const [error, setError] = useState<string | null>(null);
    const finishing = useRef(false);

    const remaining = remainingSeconds(room, now);
    const running = room.timer_status === 'running';
    const total = phaseSeconds(room);

    useEffect(() => {
        if (!running) return;
        const id = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(id);
    }, [running]);

    useEffect(() => {
        document.title = running ? `${format(remaining)} - Baithak` : 'Baithak';
        return () => { document.title = 'Baithak'; };
    }, [running, remaining]);

    const switchPhase = async (phase: Phase) => {
        const next = await updateTimer(room.id, {
            timer_phase: phase,
            timer_status: 'idle',
            timer_started_at: null,
            timer_remaining_sec: null,
        });
        onRoomChange(next);
    };

    // Phase finished while the timer was running
    useEffect(() => {
        if (!running || remaining > 0 || finishing.current) return;
        finishing.current = true;
        void (async () => {
            try {
                if (room.timer_phase === 'focus') {
                    await logFocusSession(room.id, userId, room.focus_minutes);
                    onFocusLogged();
                }
                await switchPhase(room.timer_phase === 'focus' ? 'break' : 'focus');
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Could not save the timer.');
            } finally {
                finishing.current = false;
            }
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [running, remaining]);

    const run = async (fn: () => Promise<void>) => {
        setError(null);
        try {
            await fn();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Something went wrong.');
        }
    };

    const start = () => run(async () => {
        const left = remainingSeconds(room);
        const next = await updateTimer(room.id, {
            timer_status: 'running',
            timer_started_at: new Date().toISOString(),
            timer_remaining_sec: left,
        });
        setNow(Date.now());
        onRoomChange(next);
    });

    const pause = () => run(async () => {
        const next = await updateTimer(room.id, {
            timer_status: 'paused',
            timer_started_at: null,
            timer_remaining_sec: remainingSeconds(room),
        });
        onRoomChange(next);
    });

    const reset = () => run(async () => {
        const next = await updateTimer(room.id, {
            timer_status: 'idle',
            timer_started_at: null,
            timer_remaining_sec: null,
        });
        onRoomChange(next);
    });

    const skip = () => run(() => switchPhase(room.timer_phase === 'focus' ? 'break' : 'focus'));

    const progress = total > 0 ? Math.round(((total - remaining) / total) * 100) : 0;
    const isFocus = room.timer_phase === 'focus';

    return (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-6 flex flex-col items-center gap-4">
            <span className={`text-xs font-semibold uppercase tracking-wider ${isFocus ? 'text-blue-500' : 'text-green-500'}`}>
                {isFocus ? 'Focus' : 'Break'}
            </span>
            <div className="text-6xl font-mono font-bold tabular-nums text-neutral-800 dark:text-neutral-100" aria-live="off">
                {format(remaining)}
            </div>
            <div className="w-full h-2 rounded-full bg-neutral-200 dark:bg-neutral-700 overflow-hidden">
                <div
                    className={`h-full transition-all ${isFocus ? 'bg-blue-500' : 'bg-green-500'}`}
                    style={{ width: `${progress}%` }}
                />
            </div>
            <div className="flex gap-2">
                {running ? (
                    <Button onClick={pause}><Pause className="w-4 h-4 mr-2" />Pause</Button>
                ) : (
                    <Button onClick={start}><Play className="w-4 h-4 mr-2" />{room.timer_status === 'paused' ? 'Resume' : 'Start'}</Button>
                )}
                <Button variant="outline" onClick={reset}><RotateCcw className="w-4 h-4 mr-2" />Reset</Button>
                <Button variant="outline" onClick={skip}><SkipForward className="w-4 h-4 mr-2" />Skip</Button>
            </div>
            {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
        </div>
    );
}
