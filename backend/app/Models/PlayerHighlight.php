<?php

namespace App\Models;

use App\Enums\HighlightStatus;
use Database\Factories\PlayerHighlightFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A video highlight on an athlete's portfolio. Only the video's provider and id are stored, never a free URL, so the
 * player only ever embeds YouTube (privacy-enhanced mode) or Vimeo.
 */
#[Fillable(['athlete_profile_id', 'event_id', 'added_by_id', 'sport', 'title', 'description', 'provider', 'video_id', 'start_seconds', 'status', 'decided_at', 'category', 'position', 'action_id'])]
class PlayerHighlight extends Model
{
    /** @use HasFactory<PlayerHighlightFactory> */
    use HasFactory;

    public const YOUTUBE = 'YOUTUBE';

    public const VIMEO = 'VIMEO';

    public const CATEGORIES = ['REEL', 'MATCH', 'FULL_MATCH', 'TRAINING', 'VERIFIED'];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => HighlightStatus::class,
            'start_seconds' => 'integer',
            'decided_at' => 'datetime',
        ];
    }

    /**
     * The provider, video id and start time from a YouTube or Vimeo link, or null for any other address.
     *
     * @return array{provider: string, video_id: string, start_seconds: int|null}|null
     */
    public static function parseUrl(string $url): ?array
    {
        $parts = parse_url(trim($url));
        if (! is_array($parts) || ($parts['scheme'] ?? '') !== 'https' || ! isset($parts['host'])) {
            return null;
        }
        $host = strtolower(preg_replace('/^(www\.|m\.)/', '', $parts['host']));
        $path = $parts['path'] ?? '';
        parse_str($parts['query'] ?? '', $query);
        $start = self::seconds((string) ($query['t'] ?? $query['start'] ?? ''));

        $id = match ($host) {
            'youtube.com', 'youtube-nocookie.com' => ($path === '/watch' ? ($query['v'] ?? null) : null)
                ?? (preg_match('#^/(?:shorts|embed|live)/([^/?]+)#', $path, $match) ? $match[1] : null),
            'youtu.be' => ltrim($path, '/'),
            default => null,
        };
        if (is_string($id) && preg_match('/^[A-Za-z0-9_-]{11}$/', $id)) {
            return ['provider' => self::YOUTUBE, 'video_id' => $id, 'start_seconds' => $start];
        }

        if (in_array($host, ['vimeo.com', 'player.vimeo.com'], true) && preg_match('#^/(?:video/)?(\d{6,12})/?$#', $path, $match)) {
            return ['provider' => self::VIMEO, 'video_id' => $match[1], 'start_seconds' => $start];
        }

        return null;
    }

    /** "90", "90s" and "1m30s" all mean 90 seconds. */
    private static function seconds(string $value): ?int
    {
        if (preg_match('/^\d+$/', $value)) {
            return (int) $value;
        }
        if (preg_match('/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/', $value, $match) && $value !== '') {
            return (int) ($match[1] ?? 0) * 3600 + (int) ($match[2] ?? 0) * 60 + (int) ($match[3] ?? 0);
        }

        return null;
    }

    /** The address the portfolio's player embeds. */
    public function embedUrl(): string
    {
        $start = $this->start_seconds ? $this->start_seconds : null;

        return $this->provider === self::YOUTUBE
            ? 'https://www.youtube-nocookie.com/embed/'.$this->video_id.($start ? "?start={$start}" : '')
            : 'https://player.vimeo.com/video/'.$this->video_id.($start ? "#t={$start}s" : '');
    }

    /** @return BelongsTo<AthleteProfile, $this> */
    public function athleteProfile(): BelongsTo
    {
        return $this->belongsTo(AthleteProfile::class);
    }

    /** @return BelongsTo<User, $this> */
    public function addedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'added_by_id');
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
