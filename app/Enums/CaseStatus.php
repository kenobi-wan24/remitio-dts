<?php

namespace App\Enums;

use App\Enums\Concerns\HasOptions;

enum CaseStatus: string
{
    use HasOptions;

    case Open = 'open';
    case Active = 'active';
    case OnHold = 'on_hold';
    case Closed = 'closed';
    case Archived = 'archived';   // Panel A: a closed case whose file is stored away (set only by the Archive button)

    public function label(): string
    {
        return match ($this) {
            self::Open => 'Open',
            self::Active => 'Active',
            self::OnHold => 'On Hold',
            self::Closed => 'Closed',
            self::Archived => 'Archived',
        };
    }

    /** Color name only — the Blade badge component maps it to Tailwind classes. */
    public function color(): string
    {
        return match ($this) {
            self::Open => 'blue',
            self::Active => 'green',
            self::OnHold => 'amber',
            self::Closed => 'gray',
            self::Archived => 'purple',
        };
    }

    /**
     * Statuses a person may pick in the case form. "Archived" is not one of them:
     * it is set only by the Archive button (which checks the case is closed and finished).
     */
    public static function selectable(): array
    {
        return array_diff_key(self::options(), [self::Archived->value => true]);
    }
}
