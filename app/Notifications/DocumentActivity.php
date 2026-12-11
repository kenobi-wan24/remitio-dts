<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Tells one person that a document needs their attention (handed to them, sent for review,
 * approved, returned for revision ...). Shown in the bell, and emailed when the person has an
 * email address that can receive mail and has not switched emails off.
 *
 * Sent through the queue so saving a document never waits on Gmail.
 * $data is built by App\Services\DocumentNotifier (confidential titles are already masked).
 */
class DocumentActivity extends Notification implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @param array{document_id:int, tracking_code:string, title:string, client:?string, status:string, subject:string, headline:string, actor:?string, remarks:?string, confidential:bool} $data */
    public function __construct(public array $data)
    {
        $this->afterCommit();
    }

    /** Seconds to wait before retrying a failed email (Gmail down, no internet ...). */
    public function backoff(): array
    {
        return [30, 120];
    }

    public function via(object $notifiable): array
    {
        return $notifiable->canReceiveEmail() ? ['database', 'mail'] : ['database'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $d = $this->data;

        $mail = (new MailMessage)
            ->subject("[Remitio DTS] {$d['subject']}: {$d['tracking_code']}")
            ->greeting("Hello {$notifiable->name},")
            ->line($d['headline'])
            ->line("Document: {$d['tracking_code']} · {$d['title']}");

        if (filled($d['client'])) {
            $mail->line("Client: {$d['client']}");
        }

        $mail->line("Status: {$d['status']}");

        if (filled($d['remarks'])) {
            $mail->line("Note: {$d['remarks']}");
        }

        return $mail
            ->action('Open document', route('documents.show', $d['document_id']))
            ->salutation('Remitio DTS');
    }

    public function toArray(object $notifiable): array
    {
        return $this->data;
    }
}
