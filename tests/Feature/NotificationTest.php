<?php

namespace Tests\Feature;

use App\Enums\MovementAction;
use App\Models\Client;
use App\Models\Document;
use App\Models\DocumentAttachment;
use App\Models\DocumentType;
use App\Models\User;
use App\Notifications\DocumentActivity;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** Notifications: the bell and the emails when a document is handed over or changes. */
class NotificationTest extends TestCase
{
    use RefreshDatabase;

    private const PDF = "%PDF-1.4\n1 0 obj <<>> endobj\ntrailer <<>>\n%%EOF";

    private User $secretary;

    private User $lawyer;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->secretary = User::factory()->create(['name' => 'Jessa Secretary', 'email' => 'jessa@gmail.com']);
        $this->lawyer = User::factory()->admin()->create(['name' => 'Atty. Reyes', 'email' => 'reyes@gmail.com']);
    }

    private function recordDocument(?User $holder = null, array $extra = []): Document
    {
        $this->actingAs($this->secretary)->post(route('documents.store'), [
            'title' => 'Special Power of Attorney',
            'document_type_id' => DocumentType::firstOrCreate(['name' => 'Power of Attorney'])->id,
            'client_id' => Client::factory()->create()->id,
            'date_received' => today()->toDateString(),
            'current_holder_id' => ($holder ?? $this->secretary)->id,
            ...$extra,
        ])->assertSessionHasNoErrors();

        return Document::latest('id')->firstOrFail();
    }

    private function step(User $as, Document $document, array $data)
    {
        return $this->actingAs($as)->post(route('documents.movements.store', $document), $data);
    }

    private function sendForReview(Document $d): void
    {
        $this->step($this->secretary, $d, ['action' => 'drafting_started']);
        $this->step($this->secretary, $d, [
            'action' => 'submitted_for_review',
            'lawyer_id' => $this->lawyer->id,
            'file' => UploadedFile::fake()->createWithContent('draft.pdf', self::PDF),
        ])->assertSessionHasNoErrors();
    }

    public function test_the_lawyer_is_notified_when_a_draft_is_sent_for_review(): void
    {
        $d = $this->recordDocument();
        Notification::fake();

        $this->sendForReview($d);

        Notification::assertSentTo($this->lawyer, DocumentActivity::class, function (DocumentActivity $n, array $channels) use ($d) {
            return $n->data['document_id'] === $d->id
                && $n->data['subject'] === 'For your review'
                && $channels === ['database', 'mail'];
        });
        Notification::assertNotSentTo($this->secretary, DocumentActivity::class);
    }

    public function test_the_drafter_is_notified_of_approval_and_of_a_revision_request(): void
    {
        $d = $this->recordDocument();
        $this->sendForReview($d);
        Notification::fake();

        $this->step($this->lawyer, $d, ['action' => 'revision_required', 'remarks' => 'Fix the middle name'])->assertSessionHasNoErrors();

        Notification::assertSentTo($this->secretary, DocumentActivity::class, fn (DocumentActivity $n) => $n->data['subject'] === 'Revision required'
            && $n->data['remarks'] === 'Fix the middle name');

        $this->step($this->secretary, $d, [
            'action' => 'resubmitted',
            'lawyer_id' => $this->lawyer->id,
            'file' => UploadedFile::fake()->createWithContent('draft-v2.pdf', self::PDF),
        ])->assertSessionHasNoErrors();

        $this->step($this->lawyer, $d, ['action' => 'approved', 'attachment_id' => DocumentAttachment::latest('id')->value('id')])
            ->assertSessionHasNoErrors();

        Notification::assertSentTo($this->secretary, DocumentActivity::class, fn (DocumentActivity $n) => $n->data['subject'] === 'Approved');
    }

    public function test_handing_a_document_over_notifies_the_new_holder_only(): void
    {
        $d = $this->recordDocument();
        $staff = User::factory()->create(['email' => 'staff@gmail.com']);
        Notification::fake();

        $this->step($this->secretary, $d, ['action' => 'forwarded', 'to_user_id' => $staff->id, 'remarks' => 'Please finish this'])
            ->assertSessionHasNoErrors();

        Notification::assertSentTo($staff, DocumentActivity::class, fn (DocumentActivity $n) => $n->data['subject'] === 'Handed over to you');
        Notification::assertNotSentTo($this->secretary, DocumentActivity::class);
        Notification::assertNotSentTo($this->lawyer, DocumentActivity::class);
    }

    public function test_nobody_is_notified_about_their_own_action(): void
    {
        Notification::fake();

        $d = $this->recordDocument();                                  // holder = the person recording it
        $this->step($this->secretary, $d, ['action' => 'drafting_started']);

        Notification::assertNothingSent();
    }

    public function test_a_new_document_assigned_to_someone_else_notifies_them(): void
    {
        Notification::fake();

        $d = $this->recordDocument($this->lawyer);

        Notification::assertSentTo($this->lawyer, DocumentActivity::class, fn (DocumentActivity $n) => $n->data['document_id'] === $d->id
            && $n->data['subject'] === 'New document assigned to you');
    }

    public function test_demo_addresses_and_opted_out_users_get_the_bell_but_no_email(): void
    {
        $demo = User::factory()->admin()->create(['email' => 'attorney@remitio.test']);
        $optedOut = User::factory()->admin()->create(['email' => 'quiet@gmail.com', 'notify_by_email' => false]);

        $this->assertFalse($demo->canReceiveEmail());
        $this->assertFalse($optedOut->canReceiveEmail());
        $this->assertTrue($this->lawyer->canReceiveEmail());

        $notification = new DocumentActivity([
            'document_id' => 1, 'tracking_code' => 'DOC-1', 'title' => 'x', 'client' => null, 'status' => 'Review',
            'subject' => 's', 'headline' => 'h', 'actor' => null, 'remarks' => null, 'confidential' => false,
        ]);

        $this->assertSame(['database'], $notification->via($demo));
        $this->assertSame(['database'], $notification->via($optedOut));
        $this->assertSame(['database', 'mail'], $notification->via($this->lawyer));
    }

    public function test_the_email_names_the_document_and_links_to_it(): void
    {
        $d = $this->recordDocument();
        $this->sendForReview($d);

        $record = $this->lawyer->notifications()->firstOrFail();
        $mail = (new DocumentActivity($record->data))->toMail($this->lawyer);

        $this->assertStringContainsString($d->tracking_code, $mail->subject);
        $this->assertStringContainsString('For your review', $mail->subject);
        $this->assertSame('Open document', $mail->actionText);
        $this->assertSame(route('documents.show', $d), $mail->actionUrl);
        $this->assertStringContainsString('Special Power of Attorney', implode(' ', $mail->introLines));
        $this->assertStringContainsString('Jessa Secretary', implode(' ', $mail->introLines));
    }

    public function test_a_confidential_document_is_not_announced_to_people_who_cannot_open_it(): void
    {
        $d = $this->recordDocument();
        $d->update(['is_confidential' => true]);
        $outsider = User::factory()->create(['email' => 'outsider@gmail.com']);
        $this->assertFalse($d->fresh()->isVisibleTo($outsider));

        // Anyone named in a document's history counts as assigned to it, so the safety net is checked with a
        // movement that has not been written to the history: its recipient may not open the document.
        $movement = (new \App\Models\DocumentMovement)->forceFill([
            'document_id' => $d->id,
            'action' => MovementAction::Forwarded,
            'from_user_id' => $this->secretary->id,
            'to_user_id' => $outsider->id,
            'from_status' => $d->status,
            'to_status' => $d->status,
            'acted_by' => $this->lawyer->id,
        ]);
        $movement->setRelation('document', $d->fresh());
        $movement->setRelation('actor', $this->lawyer);
        Notification::fake();

        app(\App\Services\DocumentNotifier::class)->movement($movement);

        Notification::assertNothingSent();
    }

    public function test_confidential_details_are_left_out_of_the_message(): void
    {
        $d = $this->recordDocument();
        $d->update(['is_confidential' => true]);

        $this->step($this->secretary, $d, ['action' => 'drafting_started']);
        $this->step($this->secretary, $d, [
            'action' => 'submitted_for_review',
            'lawyer_id' => $this->lawyer->id,
            'remarks' => 'Secret instructions',
            'file' => UploadedFile::fake()->createWithContent('draft.pdf', self::PDF),
        ]);

        $data = $this->lawyer->notifications()->firstOrFail()->data;
        $this->assertSame('Confidential document', $data['title']);
        $this->assertNull($data['client']);
        $this->assertNull($data['remarks']);
        $this->assertTrue($data['confidential']);
    }

    public function test_a_notification_problem_never_blocks_the_movement(): void
    {
        $d = $this->recordDocument();
        $this->mock(\App\Services\DocumentNotifier::class)->shouldReceive('movement')->andThrow(new \RuntimeException('Gmail is down'));

        $this->step($this->secretary, $d, ['action' => 'drafting_started'])->assertSessionHasNoErrors();

        $this->assertSame('for_drafting', $d->fresh()->status->value);
    }

    public function test_putting_a_document_on_hold_tells_its_holder(): void
    {
        $d = $this->recordDocument();
        Notification::fake();

        $this->actingAs($this->lawyer)->post(route('documents.hold', $d), ['reason' => "Waiting for the client's TCT"])
            ->assertSessionHasNoErrors();

        Notification::assertSentTo($this->secretary, DocumentActivity::class, fn (DocumentActivity $n) => $n->data['subject'] === 'Put on hold');
    }

    // ── the bell ─────────────────────────────────────────────

    public function test_the_bell_counts_lists_opens_and_clears_notifications(): void
    {
        $d = $this->recordDocument();
        $this->sendForReview($d);

        $this->actingAs($this->lawyer)->getJson(route('notifications.count'))->assertOk()->assertJson(['count' => 1]);

        $this->actingAs($this->lawyer)->get(route('notifications.index'))
            ->assertOk()
            ->assertSee('For your review')
            ->assertSee($d->tracking_code)
            ->assertSee('Mark all as read');

        $id = $this->lawyer->notifications()->firstOrFail()->id;
        $this->actingAs($this->lawyer)->get(route('notifications.open', $id))->assertRedirect(route('documents.show', $d));
        $this->assertNotNull($this->lawyer->notifications()->firstOrFail()->read_at);
        $this->actingAs($this->lawyer)->getJson(route('notifications.count'))->assertJson(['count' => 0]);
    }

    public function test_mark_all_as_read(): void
    {
        $this->sendForReview($this->recordDocument());
        $this->sendForReview($this->recordDocument());

        $this->assertSame(2, $this->lawyer->unreadNotifications()->count());

        $this->actingAs($this->lawyer)->post(route('notifications.read-all'))->assertRedirect();

        $this->assertSame(0, $this->lawyer->unreadNotifications()->count());
    }

    public function test_nobody_can_open_someone_elses_notification(): void
    {
        $d = $this->recordDocument();
        $this->sendForReview($d);
        $id = $this->lawyer->notifications()->firstOrFail()->id;

        $this->actingAs($this->secretary)->get(route('notifications.open', $id))->assertNotFound();
        $this->assertNull($this->lawyer->notifications()->firstOrFail()->read_at);
    }

    public function test_the_bell_shows_in_the_top_bar_with_the_unread_count(): void
    {
        $d = $this->recordDocument();
        $this->sendForReview($d);

        $this->actingAs($this->lawyer)->get(route('dashboard'))
            ->assertOk()
            ->assertSee(route('notifications.index'), false)
            ->assertSee('count: 1', false);
    }

    public function test_the_profile_can_switch_emails_off_and_on(): void
    {
        $this->actingAs($this->secretary)->patch(route('profile.update'), [
            'name' => 'Jessa Secretary', 'email' => 'jessa@gmail.com', 'notify_by_email' => '0',
        ])->assertSessionHasNoErrors();
        $this->assertFalse($this->secretary->fresh()->notify_by_email);

        $this->actingAs($this->secretary)->patch(route('profile.update'), [
            'name' => 'Jessa Secretary', 'email' => 'jessa@gmail.com', 'notify_by_email' => '1',
        ]);
        $this->assertTrue($this->secretary->fresh()->notify_by_email);

        // a form without the field leaves the choice alone
        $this->secretary->update(['notify_by_email' => false]);
        $this->actingAs($this->secretary)->patch(route('profile.update'), ['name' => 'Jessa Secretary', 'email' => 'jessa@gmail.com']);
        $this->assertFalse($this->secretary->fresh()->notify_by_email);
    }
}
