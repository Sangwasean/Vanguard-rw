<?php

namespace App\Models;

use Database\Factories\OrganizerProfileFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * An event organiser's public details: who they organise for, a bio, and the sports and districts they work in.
 */
#[Fillable(['organisation', 'bio', 'sports', 'districts'])]
class OrganizerProfile extends Model
{
    /** @use HasFactory<OrganizerProfileFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'sports' => 'array',
            'districts' => 'array',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
