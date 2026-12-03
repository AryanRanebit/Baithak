import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import RoomCard from '@/components/rooms/RoomCard';
import { useAuth } from '@/context/AuthContext';
import { createRoom, deleteRoom, listRooms, type Room } from '@/lib/rooms';

export default function StudyRoomsPage() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [rooms, setRooms] = useState<Room[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [name, setName] = useState('');
    const [focus, setFocus] = useState(25);
    const [brk, setBrk] = useState(5);

    useEffect(() => {
        let cancelled = false;
        listRooms()
            .then((rows) => { if (!cancelled) setRooms(rows); })
            .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load rooms.'); })
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, []);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user) return;
        setError(null);
        try {
            const room = await createRoom(user.id, name.trim(), focus, brk);
            navigate(`/rooms/${room.id}`);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not create the room.');
        }
    };

    const handleDelete = async (room: Room) => {
        if (!window.confirm(`Delete room "${room.name}" and its tasks?`)) return;
        try {
            await deleteRoom(room.id);
            setRooms(prev => prev.filter(r => r.id !== room.id));
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not delete the room.');
        }
    };

    return (
        <div className="flex flex-col gap-6 p-2 md:p-6 bg-gray-50 dark:bg-neutral-900/50 min-h-screen">
            <div>
                <h1 className="text-3xl font-bold text-neutral-800 dark:text-neutral-100">Study Rooms</h1>
                <p className="text-neutral-500 dark:text-neutral-400">A focus timer and a task list that remember where you left off.</p>
            </div>

            <form onSubmit={handleCreate} className="rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-5 grid gap-4 md:grid-cols-[2fr_1fr_1fr_auto] items-end">
                <div className="grid gap-2">
                    <Label htmlFor="room-name">Room name</Label>
                    <Input id="room-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. DBMS revision" maxLength={80} required />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="focus">Focus (min)</Label>
                    <Input id="focus" type="number" min={1} max={180} value={focus} onChange={(e) => setFocus(Number(e.target.value))} required />
                </div>
                <div className="grid gap-2">
                    <Label htmlFor="break">Break (min)</Label>
                    <Input id="break" type="number" min={1} max={60} value={brk} onChange={(e) => setBrk(Number(e.target.value))} required />
                </div>
                <Button type="submit">Create room</Button>
            </form>

            {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
            {loading && <p className="text-neutral-500">Loading...</p>}
            {!loading && rooms.length === 0 && <p className="text-neutral-500">No rooms yet. Create your first one above.</p>}

            <div className="grid gap-3 md:grid-cols-2">
                {rooms.map(room => <RoomCard key={room.id} room={room} onDelete={(r) => { void handleDelete(r); }} />)}
            </div>
        </div>
    );
}
