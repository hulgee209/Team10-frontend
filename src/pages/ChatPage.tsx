import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MessagesSquare } from 'lucide-react';
import { getConversations } from '@/api/conversations';
import { qk } from '@/api/queryKeys';
import { useAuth } from '@/auth/useAuth';
import { ChatThread } from '@/components/chat/ChatThread';
import { ConversationList } from '@/components/chat/ConversationList';
import { ListingPanel } from '@/components/chat/ListingPanel';
import { EmptyState } from '@/components/ui/EmptyState';

/**
 * 11 Мессеж — `/chat`, `/chat/:id`.
 * ≥1280: жагсаалт | чат | зарлал; ≥1024: жагсаалт | чат; түүнээс бага: жагсаалт эсвэл чат.
 * Шинэ мессеж socket-оор ирж cache-д нэмэгдэнэ (RealtimeProvider).
 */
export default function ChatPage() {
  const { user } = useAuth();
  const params = useParams();
  const id = params.id ? Number(params.id) : undefined;
  const validId = id !== undefined && Number.isInteger(id) && id > 0 ? id : undefined;

  const list = useQuery({ queryKey: qk.conversations, queryFn: getConversations, enabled: !!user, staleTime: 30_000 });
  const active = validId ? list.data?.find((c) => c.id === validId) : undefined;
  if (!user) return null;

  return (
    <div className="flex h-[calc(100dvh-73px)] min-h-[480px]">
      <aside className={`w-full shrink-0 border-r border-border bg-surface lg:block lg:w-[340px] xl:w-[380px] ${id ? 'hidden' : ''}`}>
        <ConversationList conversations={list.data} error={list.error} onRetry={() => void list.refetch()} activeId={validId} myId={user.id} />
      </aside>

      <section className={`min-w-0 flex-1 flex-col bg-bg lg:flex ${id ? 'flex' : 'hidden'}`}>
        {validId ? (
          <ChatThread key={validId} id={validId} myId={user.id} />
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <EmptyState icon={MessagesSquare} title="Чат сонгоно уу" description="Зүүн талын жагсаалтаас чат сонгож харилцана." />
          </div>
        )}
      </section>

      {active && (
        <aside className="hidden w-[300px] shrink-0 overflow-y-auto border-l border-border bg-surface xl:block">
          <ListingPanel conversation={active} />
        </aside>
      )}
    </div>
  );
}
