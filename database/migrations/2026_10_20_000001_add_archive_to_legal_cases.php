<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Panel revisions — Phase A (Archive).
 * A closed case can be archived: status becomes "archived" and we keep when, by whom and where
 * the case file is stored. (Documents already have an Archived status and an archive location.)
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('legal_cases', function (Blueprint $table) {
            $table->timestamp('archived_at')->nullable()->after('date_closed');
            $table->foreignId('archived_by')->nullable()->after('archived_at')->constrained('users')->nullOnDelete();
            $table->string('archive_location')->nullable()->after('archived_by');
        });
    }

    public function down(): void
    {
        // Archived cases go back to Closed before the columns disappear
        DB::table('legal_cases')->where('status', 'archived')->update(['status' => 'closed']);

        Schema::table('legal_cases', function (Blueprint $table) {
            $table->dropConstrainedForeignId('archived_by');
            $table->dropColumn(['archived_at', 'archive_location']);
        });
    }
};
