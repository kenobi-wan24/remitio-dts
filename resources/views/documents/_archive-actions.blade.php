{{--
    Panel A — dedicated Archive / Unarchive button with a small confirmation window.
    It posts to the same endpoint as the Update Tracking form, so every rule (location required,
    lawyer-only unarchive, history row, activity log) is exactly the same.
    Expects: $document, $nextSteps (array<MovementAction>)
--}}
@php
    use App\Enums\MovementAction;

    $canArchive = in_array(MovementAction::Archived, $nextSteps, true);
    $canUnarchive = in_array(MovementAction::Unarchived, $nextSteps, true);
    $reopen = old('via') === 'archive-modal' && $errors->any();
@endphp

@if ($canArchive || $canUnarchive)
    <div x-data="{ open: @js($reopen) }" class="inline-block">
        <x-button type="button" variant="secondary" :icon="$canArchive ? 'archive-box' : 'arrow-uturn-left'" x-on:click="open = true">
            {{ $canArchive ? 'Archive' : 'Unarchive' }}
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
                                {{ $canArchive ? 'Archive' : 'Unarchive' }} {{ $document->tracking_code }}?
                            </h3>
                            <p class="mt-1 text-sm text-slate-500">
                                @if ($canArchive)
                                    The matter is done and the office copy is being stored. Say where it is kept.
                                @else
                                    The document goes back to <strong>Released</strong>. The reason is saved in its tracking history.
                                @endif
                            </p>
                        </div>
                    </div>

                    <form method="POST" action="{{ route('documents.movements.store', $document) }}" class="mt-5 space-y-4">
                        @csrf
                        <input type="hidden" name="action" value="{{ $canArchive ? 'archived' : 'unarchived' }}">
                        <input type="hidden" name="via" value="archive-modal">
                        @error('action') <p class="text-xs text-red-600">{{ $message }}</p> @enderror

                        @if ($canArchive)
                            <div>
                                <label for="archive_location" class="block text-sm font-medium text-slate-700">
                                    Where is it archived? <span class="text-red-500">*</span>
                                </label>
                                <input type="text" id="archive_location" name="location" maxlength="255" required
                                    value="{{ old('via') === 'archive-modal' ? old('location') : '' }}"
                                    placeholder="e.g. Archive Room - Box 4"
                                    class="mt-1 block w-full rounded-lg border-slate-300 shadow-sm focus:border-slate-500 focus:ring-slate-500 sm:text-sm">
                                @error('location') <p class="mt-1 text-xs text-red-600">{{ $message }}</p> @enderror
                            </div>
                        @endif

                        <div>
                            <label for="archive_remarks" class="block text-sm font-medium text-slate-700">
                                {{ $canArchive ? 'Remarks (optional)' : 'Reason for unarchiving' }}
                                @unless ($canArchive) <span class="text-red-500">*</span> @endunless
                            </label>
                            <textarea id="archive_remarks" name="remarks" rows="2" maxlength="1000" @required($canUnarchive)
                                placeholder="{{ $canArchive ? 'e.g. Matter completed' : 'e.g. Client asked for a certified copy' }}"
                                class="mt-1 block w-full rounded-lg border-slate-300 shadow-sm focus:border-slate-500 focus:ring-slate-500 sm:text-sm">{{ old('via') === 'archive-modal' ? old('remarks') : '' }}</textarea>
                            @error('remarks') <p class="mt-1 text-xs text-red-600">{{ $message }}</p> @enderror
                        </div>

                        <div class="flex justify-end gap-2">
                            <x-button type="button" variant="secondary" x-on:click="open = false">Cancel</x-button>
                            <x-button :icon="$canArchive ? 'archive-box' : 'arrow-uturn-left'">{{ $canArchive ? 'Archive' : 'Unarchive' }}</x-button>
                        </div>
                    </form>
                </div>
            </div>
        </template>
    </div>
@endif
