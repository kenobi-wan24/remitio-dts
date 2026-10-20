<?php

namespace Tests\Feature;

use App\Enums\CaseStatus;
use App\Enums\DocumentStatus;
use App\Enums\MovementAction;
use App\Models\Document;
use App\Models\DocumentType;
use App\Models\LegalCase;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Panel revisions — Phase A: Archive buttons for documents and cases.
 */
class ArchiveTest extends TestCase
{
    use RefreshDatabase;

    private User $staff;

    private User $lawyer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->staff = User::factory()->create();
        $this->lawyer = User::factory()->admin()->create();
    }

    private function released(): Document
    {
        return Document::factory()->create(['status' => DocumentStatus::Released, 'physical_location' => null]);
    }

    private function closedCase(array $attributes = []): LegalCase
    {
        return LegalCase::factory()->create([
            'status' => CaseStatus::Closed,
            'date_closed' => today(),
            ...$attributes,
        ]);
    }

    private function step(User $as, Document $document, array $data)
    {
        return $this->actingAs($as)->post(route('documents.movements.store', $document), $data);
    }

    // ── Documents ───────────────────────────────────────────

    public function test_a_released_document_page_has_an_archive_button_but_other_statuses_do_not(): void
    {
        $released = $this->released();
        $inReview = Document::factory()->create(['status' => DocumentStatus::ForReview]);

        $this->actingAs($this->staff)->get(route('documents.show', $released))
            ->assertOk()
            ->assertSee('Where is it archived?', false);

        $this->actingAs($this->staff)->get(route('documents.show', $inReview))
            ->assertOk()
            ->assertDontSee('Where is it archived?', false);
    }

    public function test_archiving_needs_a_location_and_keeps_a_history_row(): void
    {
        $document = $this->released();

        $this->step($this->staff, $document, ['action' => 'archived', 'via' => 'archive-modal'])
            ->assertSessionHasErrors('location');
        $this->assertSame(DocumentStatus::Released, $document->fresh()->status);

        $this->step($this->staff, $document, ['action' => 'archived', 'location' => 'Archive Room - Box 4', 'remarks' => 'Matter completed'])
            ->assertSessionHasNoErrors();

        $document->refresh();
        $this->assertSame(DocumentStatus::Archived, $document->status);
        $this->assertSame('Archive Room - Box 4', $document->physical_location);
        $this->assertNull($document->current_holder_id);
        $this->assertSame(MovementAction::Archived, $document->movements->first()->action);
    }

    public function test_only_a_lawyer_can_unarchive_and_the_reason_is_required(): void
    {
        $document = Document::factory()->create(['status' => DocumentStatus::Archived, 'physical_location' => 'Archive Room - Box 4']);

        // staff: the step is not available
        $this->step($this->staff, $document, ['action' => 'unarchived', 'remarks' => 'Client wants a copy'])
            ->assertSessionHasErrors('action');
        $this->assertSame(DocumentStatus::Archived, $document->fresh()->status);

        // lawyer without a reason
        $this->step($this->lawyer, $document, ['action' => 'unarchived'])->assertSessionHasErrors('remarks');
        $this->assertSame(DocumentStatus::Archived, $document->fresh()->status);

        // lawyer with a reason
        $this->step($this->lawyer, $document, ['action' => 'unarchived', 'remarks' => 'Client wants a certified copy'])
            ->assertSessionHasNoErrors();

        $document->refresh();
        $this->assertSame(DocumentStatus::Released, $document->status);
        $this->assertNull($document->physical_location);
        $this->assertNull($document->current_holder_id);
        $this->assertSame(MovementAction::Unarchived, $document->movements->first()->action);
        $this->assertSame('Client wants a certified copy', $document->movements->first()->remarks);
    }

    public function test_an_archived_document_shows_unarchive_to_lawyers_only(): void
    {
        $document = Document::factory()->create(['status' => DocumentStatus::Archived]);

        $this->actingAs($this->lawyer)->get(route('documents.show', $document))
            ->assertOk()
            ->assertSee('Reason for unarchiving');

        $this->actingAs($this->staff)->get(route('documents.show', $document))
            ->assertOk()
            ->assertDontSee('Reason for unarchiving')
            ->assertSee('A lawyer can unarchive it');
    }

    public function test_the_history_shows_archive_and_unarchive_steps(): void
    {
        $document = $this->released();
        $this->step($this->staff, $document, ['action' => 'archived', 'location' => 'Archive Room - Box 4']);
        $this->step($this->lawyer, $document, ['action' => 'unarchived', 'remarks' => 'Client wants a certified copy']);

        $this->actingAs($this->lawyer)->get(route('documents.show', $document))
            ->assertOk()
            ->assertSee('Archived')
            ->assertSee('Unarchived')
            ->assertSee('Client wants a certified copy');
    }

    public function test_the_archived_tab_lists_only_archived_documents(): void
    {
        $archived = Document::factory()->create(['status' => DocumentStatus::Archived, 'title' => 'Archived Deed']);
        Document::factory()->create(['status' => DocumentStatus::Released, 'title' => 'Released Letter']);

        $this->actingAs($this->staff)->get(route('documents.index', ['status' => 'archived']))
            ->assertOk()
            ->assertSee('Archived Deed')
            ->assertDontSee('Released Letter');
    }

    // ── Cases ───────────────────────────────────────────────

    public function test_a_closed_case_with_nothing_in_process_can_be_archived(): void
    {
        $case = $this->closedCase();
        Document::factory()->forCase($case)->create(['status' => DocumentStatus::Released]);

        $this->actingAs($this->staff)->patch(route('cases.archive', $case), ['archive_location' => 'Archive Room - Cabinet 3'])
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('cases.show', $case));

        $case->refresh();
        $this->assertSame(CaseStatus::Archived, $case->status);
        $this->assertSame('Archive Room - Cabinet 3', $case->archive_location);
        $this->assertSame($this->staff->id, $case->archived_by);
        $this->assertNotNull($case->archived_at);
    }

    public function test_archiving_a_case_needs_a_location(): void
    {
        $case = $this->closedCase();

        $this->actingAs($this->staff)->patch(route('cases.archive', $case), [])
            ->assertSessionHasErrors('archive_location');
        $this->assertSame(CaseStatus::Closed, $case->fresh()->status);
    }

    public function test_a_case_that_is_not_closed_cannot_be_archived(): void
    {
        $case = LegalCase::factory()->create(['status' => CaseStatus::Active, 'date_closed' => null]);

        $this->actingAs($this->staff)->patch(route('cases.archive', $case), ['archive_location' => 'Cabinet 3'])
            ->assertSessionHas('error');
        $this->assertSame(CaseStatus::Active, $case->fresh()->status);
    }

    public function test_a_case_with_a_document_still_in_process_cannot_be_archived(): void
    {
        $case = $this->closedCase();
        Document::factory()->forCase($case)->create(['status' => DocumentStatus::ForReview]);
        Document::factory()->forCase($case)->create(['status' => DocumentStatus::Released]);

        $this->actingAs($this->staff)->patch(route('cases.archive', $case), ['archive_location' => 'Cabinet 3'])
            ->assertSessionHas('error');
        $this->assertSame(CaseStatus::Closed, $case->fresh()->status);
    }

    public function test_a_confidential_document_in_process_still_blocks_archiving_even_if_staff_cannot_see_it(): void
    {
        $case = $this->closedCase();
        Document::factory()->forCase($case)->create(['status' => DocumentStatus::Approved, 'is_confidential' => true]);

        $this->actingAs($this->staff)->patch(route('cases.archive', $case), ['archive_location' => 'Cabinet 3'])
            ->assertSessionHas('error');
        $this->assertSame(CaseStatus::Closed, $case->fresh()->status);
    }

    public function test_an_archived_case_is_not_active_and_shows_under_the_archived_tab(): void
    {
        $archived = $this->closedCase(['title' => 'Old Archived Matter']);
        $this->actingAs($this->staff)->patch(route('cases.archive', $archived), ['archive_location' => 'Cabinet 3']);
        LegalCase::factory()->create(['status' => CaseStatus::Active, 'date_closed' => null, 'title' => 'Running Matter']);

        $this->assertSame(1, LegalCase::visibleTo($this->staff)->ongoing()->count());

        $this->actingAs($this->staff)->get(route('cases.index', ['status' => 'archived']))
            ->assertOk()
            ->assertSee('Old Archived Matter')
            ->assertDontSee('Running Matter');
    }

    public function test_only_a_lawyer_can_unarchive_a_case(): void
    {
        $case = $this->closedCase();
        $this->actingAs($this->staff)->patch(route('cases.archive', $case), ['archive_location' => 'Cabinet 3']);

        $this->actingAs($this->staff)->patch(route('cases.unarchive', $case))->assertForbidden();
        $this->assertSame(CaseStatus::Archived, $case->fresh()->status);

        $this->actingAs($this->lawyer)->patch(route('cases.unarchive', $case))->assertSessionHasNoErrors();

        $case->refresh();
        $this->assertSame(CaseStatus::Closed, $case->status);
        $this->assertNull($case->archived_at);
        $this->assertNull($case->archived_by);
        $this->assertNull($case->archive_location);
    }

    public function test_an_archived_case_is_read_only_until_it_is_unarchived(): void
    {
        $case = $this->closedCase(['title' => 'Locked Matter']);
        $this->actingAs($this->staff)->patch(route('cases.archive', $case), ['archive_location' => 'Cabinet 3']);

        $this->actingAs($this->staff)->get(route('cases.edit', $case))->assertForbidden();
        $this->actingAs($this->staff)->put(route('cases.update', $case), [
            'title' => 'Changed', 'client_id' => $case->client_id, 'case_type' => 'civil',
            'status' => 'open', 'date_opened' => today()->subDay()->toDateString(),
        ])->assertForbidden();
        $this->assertSame('Locked Matter', $case->fresh()->title);

        $this->actingAs($this->staff)->get(route('cases.show', $case))
            ->assertOk()
            ->assertDontSee('/edit', false)
            ->assertSee('Cabinet 3');
    }

    public function test_archived_is_never_a_choice_in_the_case_form(): void
    {
        $case = LegalCase::factory()->create(['status' => CaseStatus::Open, 'date_closed' => null]);

        $this->actingAs($this->staff)->put(route('cases.update', $case), [
            'title' => $case->title, 'client_id' => $case->client_id, 'case_type' => $case->case_type->value,
            'status' => 'archived', 'date_opened' => today()->subDay()->toDateString(),
        ])->assertSessionHasErrors('status');
        $this->assertSame(CaseStatus::Open, $case->fresh()->status);

        $this->assertArrayNotHasKey('archived', CaseStatus::selectable());
        $this->actingAs($this->staff)->get(route('cases.edit', $case))
            ->assertOk()
            ->assertDontSee('value="archived"', false);
    }

    public function test_new_documents_cannot_be_filed_under_an_archived_case(): void
    {
        $case = $this->closedCase();
        $this->actingAs($this->staff)->patch(route('cases.archive', $case), ['archive_location' => 'Cabinet 3']);

        $this->actingAs($this->staff)->post(route('documents.store'), [
            'title' => 'Late Motion',
            'document_type_id' => DocumentType::create(['name' => 'Motion'])->id,
            'client_id' => $case->client_id,
            'legal_case_id' => $case->id,
            'date_received' => today()->toDateString(),
            'current_holder_id' => $this->staff->id,
        ])->assertSessionHasErrors('legal_case_id');

        $this->assertDatabaseMissing('documents', ['title' => 'Late Motion']);
    }

    public function test_the_permissions_page_lists_archive_and_unarchive(): void
    {
        $this->actingAs($this->lawyer)->get(route('admin.permissions'))
            ->assertOk()
            ->assertSee('Unarchive a document or a case');
    }
}
