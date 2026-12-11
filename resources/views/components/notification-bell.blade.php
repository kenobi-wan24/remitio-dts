{{-- Bell in the top bar: unread count, refreshed every 30 seconds. Opens the notifications page. --}}
@php $unread = auth()->user()->unreadNotifications()->count(); @endphp

<a href="{{ route('notifications.index') }}" aria-label="Notifications" title="Notifications"
    class="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
    x-data="{
        count: {{ $unread }},
        async poll() {
            if (document.hidden) return;
            try {
                const response = await fetch('{{ route('notifications.count') }}', { headers: { 'Accept': 'application/json' }, credentials: 'same-origin' });
                if (response.ok) this.count = (await response.json()).count;
            } catch (e) { /* offline: try again next time */ }
        },
    }"
    x-init="setInterval(() => poll(), 30000); document.addEventListener('visibilitychange', () => poll())">
    <x-icon name="bell" class="h-6 w-6" />
    <span x-show="count > 0" @if ($unread === 0) x-cloak @endif x-text="count > 99 ? '99+' : count"
        class="absolute -right-0.5 -top-0.5 flex min-h-[1.1rem] min-w-[1.1rem] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">{{ $unread > 99 ? '99+' : $unread }}</span>
</a>
