<?php

namespace App\Policies;

use App\Models\LegalCase;
use App\Models\User;

/**
 * Auto-discovered (App\Models\LegalCase → App\Policies\LegalCasePolicy).
 */
class LegalCasePolicy
{
    public function view(User $user, LegalCase $legalCase): bool
    {
        return $legalCase->isVisibleTo($user);
    }

    /** Panel A: an archived case is read-only until a lawyer unarchives it. */
    public function update(User $user, LegalCase $legalCase): bool
    {
        return ! $legalCase->isArchived() && $legalCase->isVisibleTo($user);
    }

    /** Panel A: whoever may edit a case may archive it (the controller checks it is closed and finished). */
    public function archive(User $user, LegalCase $legalCase): bool
    {
        return ! $legalCase->isArchived() && $legalCase->isVisibleTo($user);
    }

    /** Panel A: taking a case out of the archive is a lawyer's decision. */
    public function unarchive(User $user, LegalCase $legalCase): bool
    {
        return $user->isLawyer() && $legalCase->isArchived() && $legalCase->isVisibleTo($user);
    }

    /** R3: only lawyers decide what is confidential. */
    public function markConfidential(User $user, ?LegalCase $legalCase = null): bool
    {
        return $user->isLawyer();
    }

    public function delete(User $user, LegalCase $legalCase): bool
    {
        return $user->isAdmin();
    }

    public function restore(User $user, LegalCase $legalCase): bool
    {
        return $user->isAdmin();
    }
}
