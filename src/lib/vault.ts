/**
 * Vault data layer: all Supabase calls for resources and PDF storage.
 * Keeping them here means the pages only deal with plain objects.
 */
import { supabase } from '@/lib/supabase';

export type ResourceKind = 'pdf' | 'note' | 'link';
export type Visibility = 'public' | 'private';

export type Resource = {
    id: string;
    owner_id: string;
    author_name: string;
    title: string;
    description: string | null;
    kind: ResourceKind;
    body: string | null;
    file_path: string | null;
    file_name: string | null;
    file_size: number | null;
    link_url: string | null;
    tags: string[];
    visibility: Visibility;
    created_at: string;
};

export const MAX_PDF_BYTES = 10 * 1024 * 1024;
const BUCKET = 'vault';

export async function listResources(): Promise<Resource[]> {
    const { data, error } = await supabase
        .from('resources')
        .select('*')
        .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as Resource[];
}

export type NewResource = {
    ownerId: string;
    authorName: string;
    title: string;
    description: string;
    kind: ResourceKind;
    visibility: Visibility;
    tags: string[];
    body?: string;
    linkUrl?: string;
    file?: File;
};

export async function createResource(input: NewResource): Promise<void> {
    let filePath: string | null = null;

    if (input.kind === 'pdf') {
        const file = input.file;
        if (!file) throw new Error('Choose a PDF file first.');
        if (file.type !== 'application/pdf') throw new Error('Only PDF files are allowed.');
        if (file.size > MAX_PDF_BYTES) throw new Error('PDF is larger than 10 MB.');
        // {user_id}/{random}.pdf matches the storage policy in migration 004
        filePath = `${input.ownerId}/${crypto.randomUUID()}.pdf`;
        const { error: upErr } = await supabase.storage
            .from(BUCKET)
            .upload(filePath, file, { contentType: 'application/pdf' });
        if (upErr) throw upErr;
    }

    const { error } = await supabase.from('resources').insert({
        owner_id: input.ownerId,
        author_name: input.authorName,
        title: input.title,
        description: input.description || null,
        kind: input.kind,
        body: input.kind === 'note' ? input.body ?? '' : null,
        file_path: filePath,
        file_name: input.file?.name ?? null,
        file_size: input.file?.size ?? null,
        link_url: input.kind === 'link' ? input.linkUrl ?? null : null,
        tags: input.tags,
        visibility: input.visibility,
    });

    if (error) {
        // do not leave an orphan file behind if the row failed
        if (filePath) await supabase.storage.from(BUCKET).remove([filePath]);
        throw error;
    }
}

export async function deleteResource(resource: Resource): Promise<void> {
    const { error } = await supabase.from('resources').delete().eq('id', resource.id);
    if (error) throw error;
    if (resource.file_path) {
        await supabase.storage.from(BUCKET).remove([resource.file_path]);
    }
}

/** Short-lived link to view a PDF (the bucket is private). */
export async function getPdfUrl(filePath: string): Promise<string> {
    const { data, error } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(filePath, 60 * 10);
    if (error || !data) throw error ?? new Error('Could not open the file.');
    return data.signedUrl;
}
