<?php

namespace App\Services;

use App\Enums\MovementAction;
use App\Models\Document;
use App\Models\DocumentMovement;
use App\Models\User;
use App\Notifications\DocumentActivity;

/**
 * Decides who is told about a document movement, and what the message says.
 *
 * One person is notified per movement: whoever now holds the document (or, when it has just
 * left the office, whoever held it). The person who made the change is never notified about
 * their own action, and nobody is told about a document they are not allowed to open.
 */
class DocumentNotifier
{
    public function movement(DocumentMovement $movement): void
    {
        $recipientId = $movement->to_user_id ?? $movement->from_user_id;

        if (! $recipientId || (int) $recipientId === (int) $movement->acted_by) {
            return;
        }

        $recipient = User::active()->find($recipientId);

        if (! $recipient) {
            return;
        }

        $movement->loadMissing(['document.client', 'document.legalCase', 'actor']);
        $document = $movement->document;

        // R3: never tell someone about a confidential document they cannot open
        if (! $document || ! $document->isVisibleTo($recipient)) {
            return;
        }

        $recipient->notify(new DocumentActivity($this->payload($movement, $document)));
    }

    /** @return array<string, mixed> */
    public function payload(DocumentMovement $movement, Document $document): array
    {
        $actor = $movement->actor?->name ?? 'Someone';
        $status = $document->status->label();
        $confidential = $document->isConfidential();

        [$subject, $headline] = match ($movement->action) {
            MovementAction::Forwarded => ['Handed over to you', "{$actor} handed this document over to you."],
            MovementAction::SubmittedForReview => ['For your review', "{$actor} sent this document to you for review."],
            MovementAction::Resubmitted => ['Revised draft for your review', "{$actor} sent a revised draft for your review."],
            MovementAction::Approved => ['Approved', "{$actor} approved this document."],
            MovementAction::RevisionRequired => ['Revision required', "{$actor} returned this document for revision."],
            MovementAction::DraftingStarted => ['Drafting started', "{$actor} started drafting this document."],
            MovementAction::Finalized => ['Finalized', "{$actor} finalized this document."],
            MovementAction::Signed => ['Signed & sealed', "{$actor} marked this document as signed and sealed. It is ready for release."],
            MovementAction::ReleasedToClient => ['Released to client', "{$actor} released this document to the client."],
            MovementAction::Archived => ['Archived', "{$actor} archived this document."],
            // A brand-new record has no earlier status; otherwise it is a released document that came back
            MovementAction::Received => $movement->from_status === null
                ? ['New document assigned to you', "{$actor} recorded this document and assigned it to you."]
                : ['Received back', "{$actor} received this document back."],
            MovementAction::StatusCorrected => ['Status corrected', "{$actor} corrected the status to {$status}."],
            MovementAction::SentOut => ['Sent out of office', "{$actor} logged this document as out of the office."],
            MovementAction::ReturnedToOffice => ['Back in the office', "{$actor} logged this document as back in the office."],
            MovementAction::UrgencyChanged => ['Urgency changed', "{$actor} changed the urgency of this document."],
            MovementAction::PutOnHold => ['Put on hold', "{$actor} put this document on hold."],
            MovementAction::Resumed => ['Resumed', "{$actor} resumed this document."],
            default => ['Updated', "{$actor} updated this document ({$movement->action->label()})."],
        };

        return [
            'document_id' => $document->id,
            'tracking_code' => $document->tracking_code,
            // Email is less private than the app, so confidential details are left out of it
            'title' => $confidential ? 'Confidential document' : $document->title,
            'client' => $confidential ? null : $document->client?->display_name,
            'status' => $status,
            'subject' => $subject,
            'headline' => $headline,
            'actor' => $movement->actor?->name,
            'remarks' => $confidential ? null : $movement->remarks,
            'confidential' => $confidential,
        ];
    }
}
