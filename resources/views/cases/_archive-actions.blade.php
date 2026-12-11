{{--
    Panel A — Archive / Unarchive a case, with a small confirmation window.
    Archive: only for a Closed case (the controller also checks that nothing is still in process).
    Unarchive: lawyers only; the case goes back to Closed.
    Expects: $case
--}}
@php
    use App\Enums\CaseStatus;

    $canArchive = $case->status === CaseStatus::Closed && auth()->user()->can('archive', $case);
    $canUnarchive = auth()->user()->can('unarchive', $case);
    $reopen = old('via') === 'case-archive-modal' && $errors->any();
@endphp

@if ($canArchive || $canUnarchive)
    <div x-data="{ open: @js($reopen) }" class="inline-block">
        <x-button type="button" variant="secondary" :icon="$canArchive ? 'archive-box' : 'arrow-uturn-left'" x-on:click="open = true">
            {{ $canArchive ? 'Archive case' : 'Unarchive case' }}
        </x-button>

        <template x-teleport="body">
            <div x-show="open" x-cloak x-transition.opacity x-on:keydown.escape.window="open = false"
                class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                <div x-on:click.outside="open = false" x-show="open" x-transition
                    class="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
                    <div class="flex items-start gap-4">
                        <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100">
                            <x-icon :name="$canArchive ? 'archive-box' : 'arrow-uturn-left'" class="h-5 w-5 text-slate-600" />
                        </div>
                        <div>
                            <h3 class="text-base font-semibold text-slate-900">
                                {{ $canArchive ? 'Archive' : 'Unarchive' }} case {{ $case->case_code }}?
                            </h3>
                            <p class="mt-1 text-sm text-slate-500">
                                @if ($canArchive)
                                    The case is finished and its file is being stored. All of its documents must already be
                                    released or archived. Archived cases are read-only until a lawyer unarchives them.
                                @else
                                    The case goes back to <strong>Closed</strong> and can be edited again.
                                @endif
                            </p>
                        </div>
                    </div>

                    <form method="POST" action="{{ route($canArchive ? 'cases.archive' : 'cases.unarchive', $case) }}" class="mt-5 space-y-4">
                        @csrf
                        @method('PATCH')
                        <input type="hidden" name="via" value="case-archive-modal">

                        @if ($canArchive)
                            <div>
                                <label for="archive_location" class="block text-sm font-medium text-slate-700">
                                    Where is the case file kept? <span class="text-red-500">*</span>
                                </label>
                                <input type="text" id="archive_location" name="archive_location" maxlength="255" required
                                    value="{{ old('via') === 'case-archive-modal' ? old('archive_location') : '' }}"
                                    placeholder="e.g. Archive Room - Cabinet 3"
                                    class="mt-1 block w-full rounded-lg border-slate-300 shadow-sm focus:border-slate-500 focus:ring-slate-500 sm:text-sm">
                                @error('archive_location') <p class="mt-1 text-xs text-red-600">{{ $message }}</p> @enderror
                            </div>
                        @endif

                        <div class="flex justify-end gap-2">
                            <x-button type="button" variant="secondary" x-on:click="open = false">Cancel</x-button>
                            <x-button :icon="$canArchive ? 'archive-box' : 'arrow-uturn-left'">{{ $canArchive ? 'Archive case' : 'Unarchive case' }}</x-button>
                        </div>
                    </form>
                </div>
            </div>
        </template>
    </div>
@endif
