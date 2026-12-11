<?php

use App\Http\Controllers\Admin;
use App\Http\Controllers\ClientController;
use App\Http\Controllers\ClientIdController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DocumentAttachmentController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\DocumentMovementController;
use App\Http\Controllers\LegalCaseController;
use App\Http\Controllers\NotarialEntryController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\SearchController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/dashboard');

// R3: 'record.access' checks every document / case / file / notarial entry named in a URL
Route::middleware(['auth', 'record.access'])->group(function () {
    Route::get('/dashboard', DashboardController::class)->name('dashboard');

    // Profile (account self-deletion removed on purpose — users are deactivated, not deleted)
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');

    // ── Notifications (the bell; emails are sent when a document is handed over or changes) ──
    Route::get('/notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::get('/notifications/count', [NotificationController::class, 'count'])->name('notifications.count');
    Route::post('/notifications/read-all', [NotificationController::class, 'readAll'])->name('notifications.read-all');
    Route::get('/notifications/{notification}/open', [NotificationController::class, 'open'])->name('notifications.open');

    // ── Phase 7: Global search ──
    Route::get('/search', SearchController::class)->name('search');

    // ── Phase 3: Clients ──
    Route::patch('/clients/{client}/restore', [ClientController::class, 'restore'])
        ->withTrashed()
        ->name('clients.restore');
    Route::resource('clients', ClientController::class);

    // ── 11C: client valid IDs (scans stored privately; viewing is logged) ──
    Route::post('/clients/{client}/ids', [ClientIdController::class, 'store'])->name('clients.ids.store');
    Route::get('/client-ids/{client_id}/scan', [ClientIdController::class, 'scan'])->name('client-ids.scan');
    Route::delete('/client-ids/{client_id}', [ClientIdController::class, 'destroy'])->name('client-ids.destroy');

    // ── Phase 4: Cases (model is LegalCase — `case` is reserved in PHP) ──
    Route::patch('/cases/{legal_case}/restore', [LegalCaseController::class, 'restore'])
        ->withTrashed()
        ->name('cases.restore');
    // ── Panel A: archive / unarchive a case ──
    Route::patch('/cases/{legal_case}/archive', [LegalCaseController::class, 'archive'])->name('cases.archive');
    Route::patch('/cases/{legal_case}/unarchive', [LegalCaseController::class, 'unarchive'])->name('cases.unarchive');
    Route::resource('cases', LegalCaseController::class)
        ->parameters(['cases' => 'legal_case']);

    // ── Phase 5: Documents & attachments ──
    Route::patch('/documents/{document}/restore', [DocumentController::class, 'restore'])
        ->withTrashed()
        ->name('documents.restore');
    Route::resource('documents', DocumentController::class);

    Route::post('/documents/{document}/attachments', [DocumentAttachmentController::class, 'store'])
        ->name('documents.attachments.store');
    Route::get('/attachments/{attachment}/download', [DocumentAttachmentController::class, 'download'])
        ->name('attachments.download');
    Route::delete('/attachments/{attachment}', [DocumentAttachmentController::class, 'destroy'])
        ->name('attachments.destroy');

    // ── Workflow v2: Notarial Register (separate record, linked to the document) ──
    Route::get('/notarial-register', [NotarialEntryController::class, 'index'])->name('notarial.index');
    Route::post('/documents/{document}/notarial-entry', [NotarialEntryController::class, 'store'])->name('notarial.store');
    Route::get('/notarial-register/{notarial_entry}/edit', [NotarialEntryController::class, 'edit'])->name('notarial.edit');
    Route::put('/notarial-register/{notarial_entry}', [NotarialEntryController::class, 'update'])->name('notarial.update');
    Route::delete('/notarial-register/{notarial_entry}', [NotarialEntryController::class, 'destroy'])->name('notarial.destroy');

    // ── Phase 6: Tracking (append-only — no edit/delete routes on purpose) ──
    Route::post('/documents/{document}/movements', [DocumentMovementController::class, 'store'])
        ->name('documents.movements.store');

    // ── R4: urgency (lawyers) and On Hold ──
    Route::post('/documents/{document}/urgency', [\App\Http\Controllers\DocumentPriorityController::class, 'urgency'])
        ->name('documents.urgency');
    Route::post('/documents/{document}/hold', [\App\Http\Controllers\DocumentPriorityController::class, 'hold'])
        ->name('documents.hold');

    // ── Phase 10: Reports (print / save as PDF, or ?format=csv) ──
    Route::prefix('reports')->name('reports.')->controller(ReportController::class)->group(function () {
        Route::get('/', 'index')->name('index');
        Route::get('/documents', 'documents')->name('documents');
        Route::get('/movements', 'movements')->name('movements');
        Route::get('/notarial-register', 'notarial')->name('notarial');
        Route::get('/client-summary', 'clientSummary')->name('client-summary');
    });

    // ── Phase 9: Admin only ──
    Route::middleware('role:admin')->prefix('admin')->name('admin.')->group(function () {
        Route::resource('users', Admin\UserController::class)->except(['show', 'destroy']);
        Route::patch('users/{user}/toggle', [Admin\UserController::class, 'toggle'])->name('users.toggle');
        Route::put('users/{user}/password', [Admin\UserController::class, 'resetPassword'])->name('users.password');

        Route::resource('document-types', Admin\DocumentTypeController::class)
            ->except(['show', 'create'])
            ->parameters(['document-types' => 'document_type']);
        Route::patch('document-types/{document_type}/toggle', [Admin\DocumentTypeController::class, 'toggle'])
            ->name('document-types.toggle');

        Route::get('activity-logs', Admin\ActivityLogController::class)->name('activity-logs.index');
        Route::get('permissions', Admin\PermissionController::class)->name('permissions');   // R3

        // ── Phase 11: Backup & Restore ──
        Route::get('backups', [Admin\BackupController::class, 'index'])->name('backups.index');
        Route::post('backups', [Admin\BackupController::class, 'store'])->name('backups.store');
        Route::post('backups/restore', [Admin\BackupController::class, 'restore'])->name('backups.restore');
        Route::get('backups/{file}/download', [Admin\BackupController::class, 'download'])
            ->where('file', '[A-Za-z0-9._-]+')->name('backups.download');
        Route::delete('backups/{file}', [Admin\BackupController::class, 'destroy'])
            ->where('file', '[A-Za-z0-9._-]+')->name('backups.destroy');
    });
});

require __DIR__.'/auth.php';
