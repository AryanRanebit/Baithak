import { useCallback, useEffect, useState } from 'react';
import SearchBar from '../components/vault/SearchBar';
import UploadModal from '../components/vault/UploadModal';
import { Button } from '@/components/ui/button';
import { Plus, FileText, StickyNote, Link as LinkIcon, Trash2, Lock, Globe } from 'lucide-react';
import { BentoGrid, BentoCard } from '@/components/ui/bento-grid';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/context/AuthContext';
import { deleteResource, getPdfUrl, listResources, type Resource } from '@/lib/vault';

type Tab = 'all' | 'mine';

export default function TheVault() {
    const { user } = useAuth();
    const [resources, setResources] = useState<Resource[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterType, setFilterType] = useState<'All' | 'Tag' | 'Module'>('All');
    const [tab, setTab] = useState<Tab>('all');
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [openNote, setOpenNote] = useState<Resource | null>(null);

    const load = useCallback(async () => {
        try {
            setResources(await listResources());
            setError(null);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not load the vault.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const authorName =
        user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Unknown';

    const filteredResources = resources.filter((res) => {
        if (tab === 'mine' && res.owner_id !== user?.id) return false;
        const query = searchQuery.toLowerCase();
        if (filterType === 'Tag') {
            return res.tags.some(tag => tag.toLowerCase().includes(query));
        }
        if (filterType === 'Module') {
            return false; // modules arrive with subjects in v2
        }
        return (
            res.title.toLowerCase().includes(query) ||
            res.tags.some(tag => tag.toLowerCase().includes(query))
        );
    });

    const handleOpen = async (res: Resource) => {
        try {
            if (res.kind === 'pdf' && res.file_path) {
                const url = await getPdfUrl(res.file_path);
                window.open(url, '_blank', 'noopener,noreferrer');
            } else if (res.kind === 'link' && res.link_url) {
                window.open(res.link_url, '_blank', 'noopener,noreferrer');
            } else if (res.kind === 'note') {
                setOpenNote(res);
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not open this item.');
        }
    };

    const handleDelete = async (res: Resource) => {
        if (!window.confirm(`Delete "${res.title}"? This cannot be undone.`)) return;
        try {
            await deleteResource(res);
            setResources(prev => prev.filter(r => r.id !== res.id));
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not delete.');
        }
    };

    return (
        <div className="flex flex-col h-full gap-6 p-2 md:p-6 bg-gray-50 dark:bg-neutral-900/50 min-h-screen">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-neutral-800 dark:text-neutral-100">The Vault</h1>
                    <p className="text-neutral-500 dark:text-neutral-400">Your PDFs, notes and links. Share the ones you want public.</p>
                </div>
                <Button onClick={() => setIsUploadModalOpen(true)} className="bg-blue-600 hover:bg-blue-700 text-white">
                    <Plus className="w-4 h-4 mr-2" />
                    Add to Vault
                </Button>
            </div>

            <div className="flex gap-2">
                <Button variant={tab === 'all' ? 'default' : 'outline'} size="sm" onClick={() => setTab('all')}>Everything I can see</Button>
                <Button variant={tab === 'mine' ? 'default' : 'outline'} size="sm" onClick={() => setTab('mine')}>My items</Button>
            </div>

            {/* Search and Filters */}
            <div className="w-full">
                <SearchBar
                    value={searchQuery}
                    onChange={setSearchQuery}
                    filterType={filterType}
                    onFilterChange={setFilterType}
                />
            </div>

            {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
            {loading && <p className="text-neutral-500">Loading...</p>}

            {/* Content Grid */}
            <BentoGrid>
                {filteredResources.map((resource, idx) => {
                    const IconComponent =
                        resource.kind === 'pdf' ? FileText : resource.kind === 'note' ? StickyNote : LinkIcon;
                    const isOwner = resource.owner_id === user?.id;

                    return (
                        <BentoCard
                            key={resource.id}
                            name={resource.title}
                            href="#"
                            cta={resource.kind === 'pdf' ? 'Open PDF' : resource.kind === 'note' ? 'Read note' : 'Open link'}
                            onCtaClick={() => { void handleOpen(resource); }}
                            Icon={IconComponent}
                            header={
                                <div className="flex gap-2">
                                    <div className="bg-black/50 backdrop-blur-sm p-1.5 rounded-full" title={resource.visibility}>
                                        {resource.visibility === 'private' ? <Lock className="w-3 h-3 text-white" /> : <Globe className="w-3 h-3 text-white" />}
                                    </div>
                                    {isOwner && (
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-6 w-6 text-neutral-500 hover:text-red-500 bg-white/50 hover:bg-white/80"
                                            aria-label={`Delete ${resource.title}`}
                                            onClick={() => { void handleDelete(resource); }}
                                        >
                                            <Trash2 className="w-3 h-3" />
                                        </Button>
                                    )}
                                </div>
                            }
                            background={null}
                            description={
                                <div className="flex flex-col gap-2 mt-2">
                                    <span className="line-clamp-2 text-sm">{resource.description}</span>
                                    <div className="flex flex-wrap gap-1">
                                        {resource.tags.slice(0, 3).map(tag => (
                                            <Badge key={tag} variant="secondary" className="text-[10px] px-1.5 py-0 h-5">
                                                #{tag}
                                            </Badge>
                                        ))}
                                    </div>
                                    <div className="flex justify-between items-center text-xs mt-1 text-neutral-400">
                                        <span>{resource.author_name}</span>
                                        <span>{new Date(resource.created_at).toLocaleDateString()}</span>
                                    </div>
                                </div>
                            }
                            className={
                                idx % 7 === 1 || idx % 7 === 5
                                    ? "md:col-span-2 lg:col-span-2"
                                    : ""
                            }
                        />
                    );
                })}
            </BentoGrid>

            {!loading && filteredResources.length === 0 && (
                <div className="text-center py-20 text-neutral-500">
                    Nothing here yet. Add a PDF, note or link to get started.
                </div>
            )}

            {isUploadModalOpen && user && (
                <UploadModal
                    isOpen={isUploadModalOpen}
                    onClose={() => setIsUploadModalOpen(false)}
                    onUploaded={() => { setIsUploadModalOpen(false); void load(); }}
                    ownerId={user.id}
                    authorName={authorName}
                />
            )}

            <Dialog open={openNote !== null} onOpenChange={() => setOpenNote(null)}>
                <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{openNote?.title}</DialogTitle>
                    </DialogHeader>
                    <p className="whitespace-pre-wrap text-sm py-4">{openNote?.body}</p>
                    <Button variant="outline" onClick={() => setOpenNote(null)}>Close</Button>
                </DialogContent>
            </Dialog>
        </div>
    );
}
