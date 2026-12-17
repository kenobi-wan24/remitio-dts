<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Defects found in the IT 14/L final examination (DEF-005 to DEF-008). */
class FinalExamDefectsTest extends TestCase
{
    use RefreshDatabase;

    public function test_def_005_the_parties_section_gets_real_data_not_a_raw_blade_directive(): void
    {
        $this->actingAs(User::factory()->create())->get(route('documents.create'))->assertOk()
            ->assertSee('addRow()', false)
            ->assertDontSee('@js(', false);
    }

    public function test_def_006_the_system_uses_philippine_time(): void
    {
        $this->assertSame('Asia/Manila', config('app.timezone'));
        $this->assertSame('+08:00', now()->format('P'));
    }

    public function test_def_007_typed_text_is_escaped_once(): void
    {
        $user = User::factory()->admin()->create();
        $this->actingAs($user)->get(route('search', ['q' => "O'Brien & <b>Co</b>"]))->assertOk()
            ->assertSee("No results for “O'Brien & <b>Co</b>”")   // assertSee escapes once, like a correct page
            ->assertDontSee('&amp;#039;', false)
            ->assertDontSee('<b>Co</b>', false);

        $client = Client::factory()->company()->create(['company_name' => "Santos & Lim's Trading"]);
        foreach (['clients.show', 'clients.edit'] as $page) {
            $this->get(route($page, $client))->assertOk()
                ->assertDontSee('&amp;amp;', false)->assertDontSee('&amp;#039;', false);
        }
    }

    public function test_def_008_every_list_says_deleted_records(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        foreach (['clients.index', 'cases.index', 'documents.index'] as $list) {
            $this->get(route($list))->assertOk()->assertSee('Deleted records')->assertDontSee('Removed entries');
        }
        $this->delete(route('clients.destroy', $client = Client::factory()->create()))
            ->assertSessionHas('success', "Client {$client->client_code} was moved to Deleted records.");
        $this->get(route('clients.index', ['view' => 'deleted']))->assertSee('Deleted Clients');
    }
}
