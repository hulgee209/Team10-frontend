import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Loader2, MessageSquareOff, Send } from 'lucide-react';
import { getConversation, markConversationRead, sendMessage } from '@/api/conversations';
import { qk } from '@/api/queryKeys';
import type { Conversation, Message } from '@/api/types';
import { markChatNotificationsRead } from '@/components/notifications/useNotificationActions';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LinkButton } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/toast-context';
import { errorMessage, isApiError } from '@/lib/errors';
import { formatDayLabel, formatTime } from '@/lib/format';
import { appendMessage, bumpConversation, clearUnread, setActiveConversation, threadMessages, useSeenAt, type ThreadData } from '@/realtime/chatCache';

const MAX_LENGTH = 2000;

/**
 * Чатын төв хэсэг. Мессеж хуучнаас шинэ рүү; дээш гүйлгэхэд `before`-оор хуучныг татна.
 * Нээлттэй, цонх харагдаж байх үед `POST /conversations/:id/read`-ийг дуудна
 * (нээхэд уншсан төлөв автоматаар солигдохгүй).
 */
export function ChatThread({ id, myId }: { id: number; myId: number }) {
  const qc = useQueryClient();
  const thread = useInfiniteQuery({
    queryKey: qk.conversation(id),
    queryFn: ({ pageParam }) => getConversation(id, { before: pageParam }),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => (last.messages.hasMore ? last.messages.items[0]?.id : undefined),
    retry: (count, err) => !isApiError(err, 'NOT_FOUND') && count < 2,
  });
  const data = thread.data as ThreadData | undefined;
  const conversation: Conversation | undefined = data?.pages[0];
  const messages = threadMessages(data);

  useEffect(() => {
    setActiveConversation(id);
    return () => setActiveConversation(null);
  }, [id]);

  // ---------------------------------------------------------------- уншсан
  const lastIncomingId = lastOf(messages, (m) => m.senderId !== myId)?.id;
  const markedRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!conversation) return;
    const mark = () => {
      if (document.visibilityState !== 'visible') return;
      const key = lastIncomingId ?? 0;
      if (markedRef.current === key) return;
      markedRef.current = key;
      markConversationRead(id)
        .then(() => {
          clearUnread(qc, id);
          return markChatNotificationsRead(qc, id).catch(() => undefined);
        })
        .catch(() => {
          markedRef.current = undefined;
        });
    };
    mark();
    document.addEventListener('visibilitychange', mark);
    return () => document.removeEventListener('visibilitychange', mark);
  }, [id, conversation, lastIncomingId, qc]);

  if (thread.error) {
    return (
      <div className="flex flex-1 items-center justify-center">
        {isApiError(thread.error, 'NOT_FOUND') ? (
          <EmptyState
            icon={MessageSquareOff}
            title="Чат олдсонгүй"
            description="Энэ чат байхгүй эсвэл та оролцогч биш байна."
            action={<LinkButton to="/chat" variant="secondary" size="sm">Чатууд руу буцах</LinkButton>}
          />
        ) : (
          <ErrorState error={thread.error} onRetry={() => void thread.refetch()} />
        )}
      </div>
    );
  }
  if (!conversation) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ThreadHeader conversation={conversation} />
      <MessageList
        id={id}
        myId={myId}
        conversation={conversation}
        messages={messages}
        hasMore={!!thread.hasNextPage}
        loadingMore={thread.isFetchingNextPage}
        loadMore={() => void thread.fetchNextPage()}
      />
      <Composer id={id} />
    </div>
  );
}

function ThreadHeader({ conversation: c }: { conversation: Conversation }) {
  return (
    <div className="flex items-center gap-3 border-b border-border bg-surface px-4 py-3.5 sm:px-6">
      <Link to="/chat" aria-label="Буцах" className="-ml-1 rounded-sm p-1.5 text-text-2 hover:bg-surface-2 lg:hidden">
        <ArrowLeft size={20} />
      </Link>
      <Link to={`/users/${c.otherUser.id}`} className="shrink-0" aria-hidden tabIndex={-1}>
        <Avatar name={c.otherUser.fullName} url={c.otherUser.avatarUrl} size={42} />
      </Link>
      <div className="min-w-0">
        <Link to={`/users/${c.otherUser.id}`} className="block truncate text-base font-semibold text-text hover:text-primary hover:underline">
          {c.otherUser.fullName}
        </Link>
        <p className="truncate text-xs text-muted">
          {c.myRole === 'CLIENT' ? 'Зарлал эзэмшигч' : 'Сонирхогч'}
          <span className="xl:hidden"> · {c.listing.title}</span>
        </p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ мессежүүд

interface ListProps {
  id: number;
  myId: number;
  conversation: Conversation;
  messages: Message[];
  hasMore: boolean;
  loadingMore: boolean;
  loadMore: () => void;
}

function MessageList({ id, myId, conversation, messages, hasMore, loadingMore, loadMore }: ListProps) {
  const ref = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const prev = useRef<{ first?: number; last?: number; height: number }>({ height: 0 });
  const seenAt = useSeenAt(id);

  // Хуучин мессеж дээр нэмэгдвэл байрлалаа хадгална; шинэ мессеж ирвэл (доор байсан эсвэл миний) доош гүйлгэнэ.
  const first = messages[0]?.id;
  const last = messages[messages.length - 1];
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const p = prev.current;
    if (p.first !== undefined && first !== p.first && last?.id === p.last) {
      el.scrollTop += el.scrollHeight - p.height;
    } else if (last?.id !== p.last && (p.last === undefined || nearBottom.current || last?.senderId === myId)) {
      el.scrollTop = el.scrollHeight;
    }
    prev.current = { first, last: last?.id, height: el.scrollHeight };
  }, [first, last, myId]);

  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (el.scrollTop < 80 && hasMore && !loadingMore) loadMore();
  };

  // «Харсан»: нөгөө хүн socket-оор уншсанаа мэдэгдсэн, эсвэл миний мессежийн дараа хариу бичсэн.
  const lastIncomingId = lastOf(messages, (m) => m.senderId !== myId)?.id ?? 0;
  const isSeen = (m: Message) => m.id < lastIncomingId || (!!seenAt && seenAt >= m.createdAt);

  return (
    <div ref={ref} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto bg-bg px-4 py-5 sm:px-8">
      {hasMore && (
        <div className="flex justify-center pb-3">
          {loadingMore ? (
            <Loader2 size={18} className="animate-spin text-muted" />
          ) : (
            <button type="button" onClick={loadMore} className="text-xs font-medium text-primary hover:underline">
              Өмнөх мессежүүд
            </button>
          )}
        </div>
      )}
      {messages.length === 0 && (
        <p className="py-10 text-center text-sm text-muted">
          «{conversation.listing.title}» зарлалын талаар {conversation.otherUser.fullName}-тэй ярилцаж эхлээрэй.
        </p>
      )}
      <ol className="flex flex-col gap-3">
        {messages.map((m, i) => {
          const day = formatDayLabel(m.createdAt);
          const showDay = i === 0 || formatDayLabel(messages[i - 1].createdAt) !== day;
          const mine = m.senderId === myId;
          return (
            <li key={m.id} className="flex flex-col gap-3">
              {showDay && (
                <span className="self-center rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold text-text-2">{day}</span>
              )}
              {mine ? (
                <div className="flex justify-end">
                  <div className="max-w-[min(360px,85%)] rounded-[18px] bg-primary px-3.5 py-2.5">
                    <p className="whitespace-pre-wrap break-words text-sm text-surface">{m.body}</p>
                    <p className="mt-1 text-[11px] text-primary-100">
                      {formatTime(m.createdAt)}
                      {isSeen(m) && ' · Харсан'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-end gap-2">
                  <Avatar name={conversation.otherUser.fullName} url={conversation.otherUser.avatarUrl} size={28} />
                  <div className="max-w-[min(360px,80%)] rounded-[18px] border border-border bg-surface px-3.5 py-2.5">
                    <p className="whitespace-pre-wrap break-words text-sm text-text">{m.body}</p>
                    <p className="mt-1 text-[11px] text-subtle">{formatTime(m.createdAt)}</p>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ------------------------------------------------------------------ бичих

function Composer({ id }: { id: number }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Чат солигдоход талбарт focus.
  useEffect(() => {
    inputRef.current?.focus();
  }, [id]);

  // Мөрийн тоогоор өндөр нь өснө (хамгийн ихдээ ~5 мөр).
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [text]);

  const send = useMutation({
    mutationFn: (body: string) => sendMessage(id, body),
    onSuccess: (message) => {
      appendMessage(qc, id, message);
      if (!bumpConversation(qc, id, message, false)) void qc.invalidateQueries({ queryKey: qk.conversations, exact: true });
    },
    onError: (err, body) => {
      toast.error(errorMessage(err));
      setText((t) => t || body);
    },
  });

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const body = text.trim();
    if (!body || body.length > MAX_LENGTH) return;
    setText('');
    send.mutate(body);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  const tooLong = text.length > MAX_LENGTH;
  return (
    <form onSubmit={submit} className="flex items-end gap-3 border-t border-border bg-surface px-4 py-3 sm:px-6">
      <div className="flex-1">
        <textarea
          ref={inputRef}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Мессеж бичих…"
          aria-label="Мессеж"
          className={`block w-full resize-none rounded-[22px] bg-surface-2 px-4 py-2.5 text-sm text-text outline-none placeholder:text-subtle focus:ring-2 ${tooLong ? 'ring-2 ring-danger' : 'focus:ring-primary-100'}`}
        />
        {tooLong && (
          <p className="mt-1 px-4 text-xs text-danger">
            {text.length} / {MAX_LENGTH} тэмдэгт — хэтэрсэн байна.
          </p>
        )}
      </div>
      <button
        type="submit"
        aria-label="Илгээх"
        disabled={!text.trim() || tooLong}
        className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-primary text-surface transition-colors hover:bg-primary-hover disabled:opacity-50"
      >
        {send.isPending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
      </button>
      <span className="sr-only" aria-live="polite">
        {send.isPending ? 'Илгээж байна' : ''}
      </span>
    </form>
  );
}

function lastOf<T>(list: T[], pred: (x: T) => boolean): T | undefined {
  for (let i = list.length - 1; i >= 0; i--) if (pred(list[i])) return list[i];
  return undefined;
}
