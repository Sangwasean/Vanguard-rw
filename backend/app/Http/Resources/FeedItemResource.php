<?php

namespace App\Http\Resources;

use App\Models\Event;
use App\Models\OrganizationAnnouncement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Carbon;

/**
 * One feed entry: a club announcement or a newly published event.
 *
 * @property array{kind: string, occurredAt: Carbon, model: Event|OrganizationAnnouncement} $resource
 */
class FeedItemResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        ['kind' => $kind, 'occurredAt' => $occurredAt, 'model' => $model] = $this->resource;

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
