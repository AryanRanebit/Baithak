import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Trash2 } from 'lucide-react';
import { addTask, deleteTask, listTasks, setTaskDone, type RoomTask } from '@/lib/rooms';

interface TaskChecklistProps {
    roomId: string;
    userId: string;
}

export default function TaskChecklist({ roomId, userId }: TaskChecklistProps) {
    const [tasks, setTasks] = useState<RoomTask[]>([]);
    const [loading, setLoading] = useState(true);
    const [title, setTitle] = useState('');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        listTasks(roomId)
            .then((rows) => { if (!cancelled) setTasks(rows); })
            .catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load tasks.'); })
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [roomId]);

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        const text = title.trim();
        if (!text) return;
        setError(null);
        try {
            const created = await addTask(roomId, userId, text);
            setTasks(prev => [...prev, created]);
            setTitle('');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not add the task.');
        }
    };

    const toggle = async (task: RoomTask) => {
        // optimistic update, roll back if the save fails
        setTasks(prev => prev.map(t => t.id === task.id ? { ...t, done: !t.done } : t));
        try {
            await setTaskDone(task.id, !task.done);
        } catch (err) {
            setTasks(prev => prev.map(t => t.id === task.id ? { ...t, done: task.done } : t));
            setError(err instanceof Error ? err.message : 'Could not save.');
        }
    };

    const remove = async (task: RoomTask) => {
        const before = tasks;
        setTasks(prev => prev.filter(t => t.id !== task.id));
        try {
            await deleteTask(task.id);
        } catch (err) {
            setTasks(before);
            setError(err instanceof Error ? err.message : 'Could not delete.');
        }
    };

    const doneCount = tasks.filter(t => t.done).length;

    return (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 p-6 flex flex-col gap-4">
            <div className="flex items-baseline justify-between">
                <h2 className="text-lg font-semibold text-neutral-800 dark:text-neutral-100">Tasks</h2>
                <span className="text-xs text-neutral-500">{doneCount}/{tasks.length} done</span>
            </div>

            <form onSubmit={handleAdd} className="flex gap-2">
                <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="What are you working on?"
                    maxLength={200}
                    aria-label="New task"
                />
                <Button type="submit">Add</Button>
            </form>

            {loading && <p className="text-sm text-neutral-500">Loading...</p>}
            {!loading && tasks.length === 0 && (
                <p className="text-sm text-neutral-500">No tasks yet. Add the first one.</p>
            )}

            <ul className="flex flex-col gap-1">
                {tasks.map(task => (
                    <li key={task.id} className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800">
                        <input
                            type="checkbox"
                            checked={task.done}
                            onChange={() => { void toggle(task); }}
                            className="h-4 w-4"
                            aria-label={`Mark "${task.title}" as ${task.done ? 'not done' : 'done'}`}
                        />
                        <span className={`flex-1 text-sm ${task.done ? 'line-through text-neutral-400' : 'text-neutral-800 dark:text-neutral-100'}`}>
                            {task.title}
                        </span>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => { void remove(task); }} aria-label={`Delete "${task.title}"`}>
                            <Trash2 className="w-3 h-3" />
                        </Button>
                    </li>
                ))}
            </ul>

            {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
        </div>
    );
}
