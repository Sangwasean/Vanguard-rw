<?php

namespace App\Services\Competitions;

use App\Models\CompetitionSeason;
use App\Models\Event;
use Illuminate\Support\Collection;

class CompetitionSchedule
{
    /** @param list<int|null> $teams */
    public function generate(array $teams, bool $knockout): array
    {
        $slots = [];
        if ($knockout) {
            $size = 2 ** (int) ceil(log(count($teams), 2));
            $pairs = intdiv($size, 2);
            for ($i = 0; $i < $pairs; $i++) {
                $slots[] = ['id' => $i + 1, 'round' => 1, 'home' => $teams[$i], 'away' => $teams[$size - 1 - $i] ?? null];
            }
            $previous = 1;
            for ($round = 2; $pairs > 1; $round++) {
                $pairs = intdiv($pairs, 2);
                $next = count($slots) + 1;
                for ($i = 0; $i < $pairs; $i++) {
                    $slots[] = ['id' => $next + $i, 'round' => $round, 'homeFrom' => $previous + $i * 2, 'awayFrom' => $previous + $i * 2 + 1];
                }
                $previous = $next;
            }

            return $slots;
        }

        if (count($teams) % 2) {
            $teams[] = null;
        }
        $size = count($teams);
        for ($round = 1; $round < $size; $round++) {
            for ($i = 0; $i < $size / 2; $i++) {
                $home = $teams[$i];
                $away = $teams[$size - 1 - $i];
                if ($home !== null && $away !== null) {
                    $slots[] = ['id' => count($slots) + 1, 'round' => $round, 'home' => $home, 'away' => $away];
                }
            }
            $last = array_pop($teams);
            array_splice($teams, 1, 0, [$last]);
        }

        return $slots;
    }

    public function resolve(CompetitionSeason $season, Collection $matches): array
    {
        $teams = $season->teams->keyBy('id');
        $winners = [];
        $playedAt = [];
        $used = [];
        $fixtures = [];
        foreach ($season->schedule ?? [] as $slot) {
            $home = isset($slot['homeFrom']) ? ($winners[$slot['homeFrom']] ?? null) : ($slot['home'] ?? null);
            $away = isset($slot['awayFrom']) ? ($winners[$slot['awayFrom']] ?? null) : ($slot['away'] ?? null);
            $bye = $home !== null && $away === null && ! isset($slot['awayFrom']);
            $earliest = max($playedAt[$slot['homeFrom'] ?? 0] ?? 0, $playedAt[$slot['awayFrom'] ?? 0] ?? 0);
            $event = $home && $away ? $matches->first(fn (Event $match): bool => ! isset($used[$match->id]) && ! $match->isCancelled()
                && ($match->starts_at?->getTimestamp() ?? 0) >= $earliest
                && (($match->organization_id === $home && $match->opponent_organization_id === $away)
                    || ($match->organization_id === $away && $match->opponent_organization_id === $home))) : null;
            $winner = $bye ? $home : null;
            $tied = false;
            if ($event) {
                $used[$event->id] = true;
                $playedAt[$slot['id']] = $event->starts_at?->getTimestamp() ?? 0;
                if ($event->gameBoard?->isFinal()) {
                    $result = $event->gameBoard->home_score <=> $event->gameBoard->away_score;
                    $tied = $result === 0;
                    $winner = match ($result) {
                        1 => $event->organization_id,
                        -1 => $event->opponent_organization_id,
                        default => $slot['tieBreakers'][$event->id] ?? null,
                    };
                }
            }
            $winners[$slot['id']] = $winner;
            $fixtures[] = [
                'id' => $slot['id'],
                'round' => $slot['round'],
                'home' => $teams->get($home)?->name,
                'away' => $teams->get($away)?->name,
                'homeId' => $home,
                'awayId' => $away,
                'homeFrom' => $slot['homeFrom'] ?? null,
                'awayFrom' => $slot['awayFrom'] ?? null,
                'bye' => $bye,
                'tied' => $tied,
                'winner' => $teams->get($winner)?->name,
                'eventId' => $event ? (string) $event->id : null,
                'startsAt' => $event?->starts_at?->toIso8601String() ?? ($slot['planned_at'] ?? null),
                'venue' => $event?->venue_name ?? ($slot['venue'] ?? null),
                'homeScore' => $event?->gameBoard?->isFinal()
                    ? ($event->organization_id === $home ? $event->gameBoard->home_score : $event->gameBoard->away_score) : null,
                'awayScore' => $event?->gameBoard?->isFinal()
                    ? ($event->organization_id === $home ? $event->gameBoard->away_score : $event->gameBoard->home_score) : null,
                'hasMatchCentre' => $event?->isPublicMatch() ?? false,
            ];
        }

        return $fixtures;
    }
}
