<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('event_invitations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('athlete_profile_id')->constrained()->cascadeOnDelete();
            $table->string('status', 12)->default('PENDING');
            $table->timestamps();
            $table->unique(['event_id', 'athlete_profile_id']);
        });

        DB::table('contact_requests')
            ->whereNotNull('trial_event_title')
            ->where('message', 'like', '%Event: /events/%')
            ->chunkById(200, function ($requests): void {
                foreach ($requests as $request) {
                    $reply = DB::table('messages')
                        ->join('conversations', 'conversations.id', '=', 'messages.conversation_id')
                        ->where('conversations.contact_request_id', $request->id)
                        ->where('messages.trial_event_title', $request->trial_event_title)
                        ->where('messages.trial_starts_at', $request->trial_starts_at)
                        ->orderBy('messages.id')
                        ->value('messages.trial_response');
                    $this->importInvite($request->message, $request->requester_id, $request->athlete_profile_id, $request->status === 'DENIED' || $reply === 'DECLINED', $request->created_at);
                }
            });

        DB::table('messages')
            ->join('conversations', 'conversations.id', '=', 'messages.conversation_id')
            ->whereColumn('messages.sender_id', 'conversations.requester_id')
            ->whereNotNull('messages.trial_event_title')
            ->where('messages.body', 'like', '%Event: /events/%')
            ->select('messages.id', 'messages.body', 'messages.sender_id', 'conversations.athlete_profile_id', 'messages.trial_response', 'messages.created_at')
            ->chunkById(200, function ($messages): void {
                foreach ($messages as $message) {
                    $this->importInvite($message->body, $message->sender_id, $message->athlete_profile_id, $message->trial_response === 'DECLINED', $message->created_at);
                }
            }, 'messages.id', 'id');
    }

    private function importInvite(string $body, int $senderId, int $athleteId, bool $declined, string $sentAt): void
    {
        if (! preg_match('~\n\nEvent: /events/([1-9]\d*)$~D', $body, $match)
            || ! DB::table('events')->where('id', $match[1])->where('organizer_id', $senderId)->exists()) {
            return;
        }

        $key = ['event_id' => $match[1], 'athlete_profile_id' => $athleteId];
        $registered = DB::table('event_registrations')->where($key)->exists();
        DB::table('event_invitations')->upsert([
            ...$key,
            'status' => $registered ? 'ACCEPTED' : ($declined ? 'DECLINED' : 'PENDING'),
            'created_at' => $sentAt,
            'updated_at' => $sentAt,
        ], ['event_id', 'athlete_profile_id'], ['status', 'updated_at']);
    }

    public function down(): void
    {
        Schema::dropIfExists('event_invitations');
    }
};
