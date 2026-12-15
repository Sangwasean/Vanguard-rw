<?php

namespace App\Http\Resources;

use App\Models\AthleteMilestone;
use App\Models\Event;
use App\Models\OrganizationAnnouncement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\URL;

/**
 * One feed entry: a club announcement, a newly published event, an athlete milestone or a finished match's result.
 *
 * @property array{kind: string, occurredAt: Carbon, model: Event|OrganizationAnnouncement|AthleteMilestone} $resource
 */
class FeedItemResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        ['kind' => $kind, 'occurredAt' => $occurredAt, 'model' => $model] = $this->resource;

        if ($model instanceof AthleteMilestone) {
            $athlete = $model->athleteProfile;
            $lastName = $athlete->isMinor() ? mb_substr($athlete->last_name, 0, 1).'.' : $athlete->last_name;
            $attachments = $model->attachments ?? [];
            foreach (['cover', 'video'] as $media) {
                if (isset($attachments[$media.'Path'])) {
                    $attachments[$media.'Url'] = URL::temporarySignedRoute('milestone.media', now()->addHours(2), [
                        'milestone' => $model->id,
                        'media' => $media,
                    ]);
                }
            }

            return [
                'id' => "milestone-{$model->id}",
                'kind' => $kind,
                'occurredAt' => $occurredAt->toIso8601String(),
                'milestone' => [
                    'id' => (string) $model->id,
                    'title' => $model->title,
                    'sport' => $model->sport,
                    'achievedOn' => $model->achieved_on->toDateString(),
                    'athleteName' => trim("{$athlete->first_name} {$lastName}"),
                    'body' => $model->body,
                    'attachments' => [
                        'links' => $attachments['links'] ?? [],
                        'coverUrl' => $attachments['coverUrl'] ?? null,
                        'videoUrl' => $attachments['videoUrl'] ?? null,
                    ],
                    'likes' => (int) $model->likes_count,
                    'comments' => (int) $model->comments_count,
                    'liked' => (bool) $model->liked_by_viewer,
                    'mentions' => array_map(fn (array $tag): array => ['name' => $tag['name'], 'href' => $tag['href']], $model->mentions ?? []),
                ],
            ];
        }

        if ($kind === 'MATCH_RESULT' && $model instanceof Event) {
            return [
                'id' => "match-{$model->id}",
                'kind' => $kind,
                'occurredAt' => $occurredAt->toIso8601String(),
                'match' => (new MatchResource($model))->resolve($request),
            ];
        }

        if ($model instanceof Event) {
            return [
                'id' => "event-{$model->id}",
                'kind' => $kind,
                'occurredAt' => $occurredAt->toIso8601String(),
                'event' => [
                    'id' => (string) $model->id,
                    'type' => $model->type,
                    'sport' => $model->sport,
                    'title' => $model->title,
                    'host' => $model->host_name,
                    'startsAt' => $model->starts_at->toIso8601String(),
                    'venue' => $model->venue_name,
                    'district' => $model->district,
                    'feeRwf' => $model->fee_rwf,
                    'minAge' => $model->min_age,
                    'maxAge' => $model->max_age,
                ],
            ];
        }

        return [
            'id' => "announcement-{$model->id}",
            'kind' => $kind,
            'occurredAt' => $occurredAt->toIso8601String(),
            'body' => $model->body,
            'organization' => [
                'slug' => $model->organization->slug,
                'name' => $model->organization->name,
                'verified' => $model->organization->verified_at !== null,
            ],
        ];
    }
}
