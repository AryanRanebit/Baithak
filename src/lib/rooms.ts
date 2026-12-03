/** Study room data layer + timer math. */
import { supabase } from '@/lib/supabase';

export type Phase = 'focus' | 'break';
export type TimerStatus = 'idle' | 'running' | 'paused';

export type Room = {
    id: string;
    owner_id: string;
    name: string;
    focus_minutes: number;
    break_minutes: number;
    timer_phase: Phase;
    timer_status: TimerStatus;
    timer_started_at: string | null;
    timer_remaining_sec: number | null;
    created_at: string;
};

export type RoomTask = {
    id: string;
    room_id: string;
    title: string;
    done: boolean;
    created_at: string;
};

export function phaseSeconds(room: Room, phase: Phase = room.timer_phase): number {
    return (phase === 'focus' ? room.focus_minutes : room.break_minutes) * 60;
}

/**
 * Seconds left right now. Derived from timestamps (not a ticking counter),
 * so it stays correct after a refresh or a sleeping tab.
 */
export function remainingSeconds(room: Room, nowMs: number = Date.now()): number {
    if (room.timer_status === 'idle') return phaseSeconds(room);
    const base = room.timer_remaining_sec ?? phaseSeconds(room);
    if (room.timer_status === 'paused' || !room.timer_started_at) return base;
    const elapsed = Math.floor((nowMs - new Date(room.timer_started_at).getTime()) / 1000);
    return Math.max(0, base - elapsed);
}

export async function listRooms(): Promise<Room[]> {
    const { data, error } = await supabase
        .from('study_rooms')
        .select('*')
        .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as Room[];
}

export async function getRoom(id: string): Promise<Room | null> {
    const { data, error } = await supabase
        .from('study_rooms')
        .select('*')
        .eq('id', id)
        .maybeSingle();
    if (error) throw error;
    return (data as Room | null) ?? null;
}

export async function createRoom(ownerId: string, name: string, focus: number, brk: number): Promise<Room> {
    const { data, error } = await supabase
        .from('study_rooms')
        .insert({ owner_id: ownerId, name, focus_minutes: focus, break_minutes: brk })
        .select('*')
        .single();
    if (error) throw error;
    return data as Room;
}

export async function deleteRoom(id: string): Promise<void> {
    const { error } = await supabase.from('study_rooms').delete().eq('id', id);
    if (error) throw error;
}

export async function updateTimer(
    id: string,
    patch: Partial<Pick<Room, 'timer_phase' | 'timer_status' | 'timer_started_at' | 'timer_remaining_sec'>>,
): Promise<Room> {
    const { data, error } = await supabase
        .from('study_rooms')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
    if (error) throw error;
    return data as Room;
}

export async function logFocusSession(roomId: string, userId: string, minutes: number): Promise<void> {
    const { error } = await supabase
        .from('room_sessions')
        .insert({ room_id: roomId, user_id: userId, focus_minutes: minutes });
    if (error) throw error;
}

export async function countSessions(roomId: string): Promise<number> {
    const { count, error } = await supabase
        .from('room_sessions')
        .select('id', { count: 'exact', head: true })
        .eq('room_id', roomId);
    if (error) throw error;
    return count ?? 0;
}

export async function listTasks(roomId: string): Promise<RoomTask[]> {
    const { data, error } = await supabase
        .from('room_tasks')
        .select('*')
        .eq('room_id', roomId)
        .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []) as RoomTask[];
}

export async function addTask(roomId: string, userId: string, title: string): Promise<RoomTask> {
    const { data, error } = await supabase
        .from('room_tasks')
        .insert({ room_id: roomId, user_id: userId, title })
        .select('*')
        .single();
    if (error) throw error;
    return data as RoomTask;
}

export async function setTaskDone(id: string, done: boolean): Promise<void> {
    const { error } = await supabase.from('room_tasks').update({ done }).eq('id', id);
    if (error) throw error;
}

export async function deleteTask(id: string): Promise<void> {
    const { error } = await supabase.from('room_tasks').delete().eq('id', id);
    if (error) throw error;
}
