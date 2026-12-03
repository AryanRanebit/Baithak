import React, { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { createResource, MAX_PDF_BYTES, type ResourceKind, type Visibility } from '@/lib/vault';

interface UploadModalProps {
    isOpen: boolean;
    onClose: () => void;
    onUploaded: () => void;
    ownerId: string;
    authorName: string;
}

export default function UploadModal({ isOpen, onClose, onUploaded, ownerId, authorName }: UploadModalProps) {
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [kind, setKind] = useState<ResourceKind>('pdf');
    const [visibility, setVisibility] = useState<Visibility>('private');
    const [tags, setTags] = useState('');
    const [linkUrl, setLinkUrl] = useState('');
    const [body, setBody] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0] ?? null;
        setError(null);
        if (f && f.type !== 'application/pdf') {
            setError('Only PDF files are allowed.');
            setFile(null);
            return;
        }
        if (f && f.size > MAX_PDF_BYTES) {
            setError('PDF is larger than 10 MB.');
            setFile(null);
            return;
        }
        setFile(f);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (kind === 'pdf' && !file) return setError('Choose a PDF file.');
        if (kind === 'note' && !body.trim()) return setError('Write something in the note.');
        if (kind === 'link' && !/^https?:\/\//i.test(linkUrl.trim())) {
            return setError('Link must start with http:// or https://');
        }

        setSaving(true);
        try {
            await createResource({
                ownerId,
                authorName,
                title: title.trim(),
                description: description.trim(),
                kind,
                visibility,
                tags: tags.split(',').map(t => t.trim()).filter(Boolean),
                body: body.trim(),
                linkUrl: linkUrl.trim(),
                file: file ?? undefined,
            });
            onUploaded();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Upload failed. Try again.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[525px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Add to Vault</DialogTitle>
                    <DialogDescription>
                        Upload a PDF, write a note or save a link. Private items are only visible to you.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="grid gap-4 py-4">

                    <div className="grid grid-cols-2 gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="type">Type</Label>
                            <Select onValueChange={(val: string) => setKind(val as ResourceKind)} defaultValue={kind}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select type" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="pdf">PDF</SelectItem>
                                    <SelectItem value="note">Note</SelectItem>
                                    <SelectItem value="link">Link</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="grid gap-2">
                            <Label>Visibility</Label>
                            <RadioGroup defaultValue="private" onValueChange={(val: string) => setVisibility(val as Visibility)} className="flex items-center space-x-2 mt-2">
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="private" id="r1" />
                                    <Label htmlFor="r1">Private</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="public" id="r2" />
                                    <Label htmlFor="r2">Public</Label>
                                </div>
                            </RadioGroup>
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="title">Title</Label>
                        <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Calculus Notes" maxLength={200} required />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="description">Description</Label>
                        <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Brief description (optional)" />
                    </div>

                    {kind === 'pdf' && (
                        <div className="grid gap-2">
                            <Label htmlFor="file">PDF file (max 10 MB)</Label>
                            <Input id="file" type="file" accept="application/pdf" onChange={handleFile} />
                        </div>
                    )}
                    {kind === 'note' && (
                        <div className="grid gap-2">
                            <Label htmlFor="body">Note</Label>
                            <Textarea id="body" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write your note here..." rows={6} />
                        </div>
                    )}
                    {kind === 'link' && (
                        <div className="grid gap-2">
                            <Label htmlFor="url">URL</Label>
                            <Input id="url" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://..." />
                        </div>
                    )}

                    <div className="grid gap-2">
                        <Label htmlFor="tags">Tags</Label>
                        <Input id="tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="math, physics, notes (comma separated)" />
                    </div>

                    {error && <p className="text-sm text-red-500" role="alert">{error}</p>}

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
                        <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save'}</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
