<?php

namespace App\Http\Resources\Scout;

use App\Models\RecruitmentCase;
use App\Models\RecruitmentStageChange;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin RecruitmentCase
 */
class RecruitmentCaseResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'stage' => $this->stage->value,
            'stageLabel' => $this->stage->label(),
            'stageChangedAt' => $this->stage_changed_at->toIso8601String(),
            'notes' => $this->notes ?? '',
            'followUpOn' => $this->follow_up_on?->toDateString(),
            'followUpNote' => $this->follow_up_note ?? '',
            'followUpDue' => $this->follow_up_on !== null && $this->follow_up_on->isBefore(now()->addDay()->startOfDay()),
            'createdAt' => $this->created_at->toIso8601String(),
            'athlete' => AthleteSummary::of($this->athleteProfile),
            'canAssign' => $this->user_id === $request->user()?->id,
            'assignee' => $this->whenLoaded('assignee', fn () => $this->assignee
                ? trim("{$this->assignee->first_name} {$this->assignee->last_name}") : null, null),
            'history' => $this->whenLoaded('history', fn (): array => $this->history->map(fn (RecruitmentStageChange $change): array => [
                'from' => $change->from_stage?->value,
                'to' => $change->to_stage->value,
                'toLabel' => $change->to_stage->label(),
                'note' => $change->note ?? '',
                'at' => $change->created_at->toIso8601String(),
            ])->all()),
        ];
    }
}
