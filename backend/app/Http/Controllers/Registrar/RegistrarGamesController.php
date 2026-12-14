<?php

namespace App\Http\Controllers\Registrar;

use App\Http\Controllers\Controller;
use App\Models\Event;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RegistrarGamesController extends Controller
{
    /** Completed match boards created by this registrar or assigned to them. */
    public function index(Request $request): JsonResponse
    {
        $registrar = $request->user();
        $games = Event::query()
            ->where('type', 'MATCH')
            ->where(function ($query) use ($registrar): void {
                $query->where('organizer_id', $registrar->id)
                    ->orWhereHas('assignedRegistrars', fn ($users) => $users->whereKey($registrar->id));
            })
            ->whereHas('gameBoard', fn ($query) => $query->where('status', 'FINAL'))
            ->with(['organization', 'opponentOrganization', 'gameBoard'])
            ->orderByDesc('starts_at')
            ->get()
            ->map(fn (Event $event): array => [
                'id' => (string) $event->id,
                'title' => $event->title,
                'sport' => $event->sport,
                'playedAt' => $event->starts_at?->toIso8601String(),
                'venue' => $event->venue_name,
                'home' => [
                    'name' => $event->organization?->name ?? $event->host_name,
                    'score' => (int) $event->gameBoard->home_score,
                ],
                'away' => [
                    'name' => $event->opponentOrganization?->name ?? 'Opponent',
                    'score' => (int) $event->gameBoard->away_score,
                ],
            ])
            ->values();

        return response()->json(['data' => $games])->header('Cache-Control', 'private, no-store');
    }
}
