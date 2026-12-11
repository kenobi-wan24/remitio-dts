<x-app-layout title="Notifications">
    <x-page-header title="Notifications"
        subtitle="{{ $unreadCount > 0 ? $unreadCount.' unread' : 'You are all caught up' }}">
        @if ($unreadCount > 0)
            <x-slot name="actions">
                <form method="POST" action="{{ route('notifications.read-all') }}">
                    @csrf
                    <x-button variant="secondary" icon="check-circle">Mark all as read</x-button>
                </form>
            </x-slot>
        @endif
    </x-page-header>

    @if ($notifications->isEmpty())
        <x-empty-state icon="bell" title="No notifications yet"
            message="You will be told here (and by email) when a document is handed to you, sent for review, approved or returned for revision." />
    @else
        <x-card :padding="false">
            <ul class="divide-y divide-slate-100">
                @foreach ($notifications as $notification)
                    @php $n = $notification->data; @endphp
                    <li>
                        <a href="{{ route('notifications.open', $notification->id) }}"
                            class="flex items-start gap-3 px-5 py-4 hover:bg-slate-50 {{ $notification->read_at ? '' : 'bg-blue-50/40' }}">
                            <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full {{ $notification->read_at ? 'bg-transparent' : 'bg-blue-600' }}"></span>
                            <div class="min-w-0 flex-1">
                                <p class="text-sm {{ $notification->read_at ? 'text-slate-700' : 'font-semibold text-slate-900' }}">
                                    {{ $n['subject'] ?? 'Document update' }}
                                    <span class="font-mono text-xs font-normal text-slate-500">· {{ $n['tracking_code'] ?? '' }}</span>
                                </p>
                                <p class="text-sm text-slate-600">{{ $n['headline'] ?? '' }}</p>
                                <p class="mt-0.5 truncate text-xs text-slate-500">
                                    {{ $n['title'] ?? '' }}@if (! empty($n['client'])) · {{ $n['client'] }}@endif
                                    @if (! empty($n['status'])) · {{ $n['status'] }}@endif
                                </p>
                                @if (! empty($n['remarks']))
                                    <p class="mt-1 text-xs italic text-slate-500">"{{ \Illuminate\Support\Str::limit($n['remarks'], 140) }}"</p>
                                @endif
                            </div>
                            <span class="shrink-0 whitespace-nowrap text-xs text-slate-400" title="{{ $notification->created_at->format('M d, Y g:i A') }}">{{ $notification->created_at->diffForHumans() }}</span>
                        </a>
                    </li>
                @endforeach
            </ul>
        </x-card>

        <div class="mt-4">{{ $notifications->links() }}</div>
    @endif
</x-app-layout>
