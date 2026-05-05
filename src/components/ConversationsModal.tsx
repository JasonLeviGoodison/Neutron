import React from "react";
import Modal from "./Modal";
import { useAgent } from "../contexts/AgentContext";

interface ConversationsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PAGE_SIZE = 20;

const ConversationsModal: React.FC<ConversationsModalProps> = ({ isOpen, onClose }) => {
  const { listConversations, openConversation } = useAgent();
  const [page, setPage] = React.useState(0);
  const [total, setTotal] = React.useState(0);
  const [items, setItems] = React.useState<
    { id: string; title: string; updatedAt: string; numMessages: number }[]
  >([]);
  const [loading, setLoading] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const { items, total } = await listConversations(page, PAGE_SIZE);
      setItems(items);
      setTotal(total);
    } finally {
      setLoading(false);
    }
  }, [page, listConversations]);

  React.useEffect(() => {
    if (isOpen) {
      void load();
    }
  }, [isOpen, load]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Conversations" data-overlay-interactive>
      <div className="p-0">
        <div className="flex items-center justify-between mb-2">
          <div className="text-xs text-zinc-400">{total} total</div>
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <button
              className="px-2 py-1 rounded bg-zinc-800/60 text-zinc-300 disabled:opacity-50"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0 || loading}
            >
              Prev
            </button>
            <div>
              Page {page + 1} / {pages}
            </div>
            <button
              className="px-2 py-1 rounded bg-zinc-800/60 text-zinc-300 disabled:opacity-50"
              onClick={() => setPage((p) => p + 1)}
              disabled={(page + 1) * PAGE_SIZE >= total || loading}
            >
              Next
            </button>
          </div>
        </div>
        <div className="max-h-[60vh] overflow-y-auto">
          {loading && items.length === 0 && (
            <div className="text-sm text-zinc-400 px-2 py-3">Loading…</div>
          )}
          {!loading && items.length === 0 && (
            <div className="text-sm text-zinc-400 px-2 py-3">No conversations found</div>
          )}
          {items.map((c) => (
            <button
              key={c.id}
              className="w-full text-left px-3 py-2 text-sm hover:bg-zinc-800/60 text-zinc-200 rounded"
              onClick={async () => {
                await openConversation(c.id);
                onClose();
              }}
              title={c.title}
            >
              <div className="line-clamp-1 font-medium">{c.title}</div>
              <div className="text-xs text-zinc-500">
                {new Date(c.updatedAt).toLocaleString()} • {c.numMessages} messages
              </div>
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
};

export default ConversationsModal;
