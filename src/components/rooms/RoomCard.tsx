import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Trash2, Timer } from 'lucide-react';
import type { Room } from '@/lib/rooms';

interface RoomCardProps {
    room: Room;
    onDelete: (room: Room) => void;
}

export default function RoomCard({ room, onDelete }: RoomCardProps) {
    return (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-5 flex items-center justify-between gap-4">
            <Link to={`/rooms/${room.id}`} className="flex items-center gap-3 flex-1 min-w-0">
                <Timer className="h-8 w-8 text-blue-500 shrink-0" />
                <div className="min-w-0">
                    <p className="font-semibold text-neutral-800 dark:text-neutral-100 truncate">{room.name}</p>
                    <p className="text-xs text-neutral-500">
                        {room.focus_minutes} min focus / {room.break_minutes} min break
                        {room.timer_status === 'running' && ' - running'}
                    </p>
                </div>
            </Link>
            <Button variant="ghost" size="icon" onClick={() => onDelete(room)} aria-label={`Delete room ${room.name}`}>
                <Trash2 className="w-4 h-4" />
            </Button>
        </div>
    );
}
