import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import PomodoroTimer from '@/components/rooms/PomodoroTimer';
import TaskChecklist from '@/components/rooms/TaskChecklist';
import { useAuth } from '@/context/AuthContext';
import { countSessions, getRoom, type Room } from '@/lib/rooms';

export default function StudyRoomPage() {
    const { id } = useParams<{ id: string }>();
    const { user } = useAuth();
    const [room, setRoom] = useState<Room | null>(null);
    const [sessions, setSessions] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!id) return;
        let cancelled = false;
        Promise.all([getRoom(id), countSessions(id)])
            .then(([r, n]) => {
                if (cancelled) return;
                setRoom(r);
                setSessions(n);
            })
            .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load the room.'); })
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [id]);

    const refreshSessions = useCallback(() => {
        if (id) countSessions(id).then(setSessions).catch(() => { /* count is cosmetic */ });
    }, [id]);

    if (loading) return <div className="p-6 text-neutral-500">Loading...</div>;
    if (error) return <div className="p-6 text-red-500" role="alert">{error}</div>;
    if (!room || !user) {
        return (
            <div className="p-6">
                <p className="text-neutral-500">Room not found.</p>
                <Link to="/rooms" className="text-blue-500 underline">Back to rooms</Link>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-6 p-2 md:p-6 bg-gray-50 dark:bg-neutral-900/50 min-h-screen">
            <div>
                <Link to="/rooms" className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200">
                    <ArrowLeft className="w-4 h-4" /> All rooms
                </Link>
                <h1 className="text-3xl font-bold text-neutral-800 dark:text-neutral-100 mt-2">{room.name}</h1>
                <p className="text-neutral-500 dark:text-neutral-400">
                    {sessions} focus session{sessions === 1 ? '' : 's'} completed
                </p>
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
                <PomodoroTimer room={room} userId={user.id} onRoomChange={setRoom} onFocusLogged={refreshSessions} />
                <TaskChecklist roomId={room.id} userId={user.id} />
            </div>
        </div>
    );
}
