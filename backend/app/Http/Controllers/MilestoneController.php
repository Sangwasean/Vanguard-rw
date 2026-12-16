<?php

namespace App\Http\Controllers;

use App\Http\Requests\SaveAthleteDraftRequest;
use App\Http\Resources\FeedItemResource;
use App\Models\AthleteMilestone;
use App\Models\AthleteProfile;
use App\Models\MilestoneComment;
use App\Models\Organization;
use App\Models\User;
use App\Services\Notifications\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

class MilestoneController extends Controller
{
    public function mentions(Request $request): JsonResponse
    {
        $validated = $request->validate(['q' => ['required', 'string', 'min:2', 'max:80']]);
        $pattern = '%'.addcslashes(Str::lower($validated['q']), '%_\\').'%';
        $people = User::query()->whereNotNull('email_verified_at')->whereNotNull('first_name')
            ->whereRaw("lower(first_name || ' ' || coalesce(substr(last_name, 1, 1), '')) like ?", [$pattern])
            ->orderBy('first_name')->orderBy('id')->limit(6)->get()
            ->map($this->person(...));
        $organizations = Organization::query()->whereRaw('lower(name) like ?', [$pattern])
            ->orderBy('name')->orderBy('id')->limit(6)->get()
            ->map($this->organization(...));

        return response()->json(['data' => $people->concat($organizations)->values()]);
    }

    public function store(Request $request, AthleteProfile $athlete, Notifier $notifier): JsonResponse
    {
        Gate::authorize('publishMilestone', $athlete);
        $data = $request->validate([
            'title' => ['required', 'string', 'max:120'],
            'sport' => ['required', Rule::in(array_keys(SaveAthleteDraftRequest::POSITIONS))],
            'achievedOn' => ['required', 'date_format:Y-m-d', 'before_or_equal:today'],
            'body' => ['nullable', 'string', 'max:1500'],
            'links' => ['sometimes', 'array', 'list', 'max:5'],
            'links.*' => ['required', 'url:https,http', 'max:2048', 'distinct'],
            'coverUrl' => ['nullable', 'url:https', 'max:2048'],
            'videoUrl' => ['nullable', 'url:https', 'max:2048'],
            'coverFile' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp', 'max:5120', 'prohibits:coverUrl'],
            'videoFile' => ['nullable', 'file', 'mimes:mp4,webm', 'max:25600', 'prohibits:videoUrl'],
            'mentions' => ['sometimes', 'array', 'list', 'max:10'],
            'mentions.*' => ['required', 'array:kind,id'],
            'mentions.*.kind' => ['required', 'in:person,organization'],
            'mentions.*.id' => ['required', 'integer', 'min:1'],
        ]);

        $selected = collect($data['mentions'] ?? [])->unique(fn (array $tag): string => "{$tag['kind']}:{$tag['id']}");
        $people = User::query()->whereNotNull('email_verified_at')->whereNotNull('first_name')
            ->whereIn('id', $selected->where('kind', 'person')->pluck('id'))->get();
        $organizations = Organization::query()->with('admins')
            ->whereIn('id', $selected->where('kind', 'organization')->pluck('id'))->get();
        if ($selected->count() !== $people->count() + $organizations->count()) {
            throw ValidationException::withMessages(['mentions' => 'A tag is no longer available. Remove it and try again.']);
        }

        $attachments = [
            'links' => $data['links'] ?? [],
            'coverUrl' => $data['coverUrl'] ?? null,
            'videoUrl' => $data['videoUrl'] ?? null,
        ];
        $storedPaths = [];
        try {
            foreach (['cover', 'video'] as $kind) {
                $file = $request->file($kind.'File');
                if ($file) {
                    $path = $file->store('milestone-media', 'local');
                    abort_if($path === false, 500, 'Could not save the uploaded media.');
                    $storedPaths[] = $path;
                    $attachments[$kind.'Path'] = $path;
                    $attachments[$kind.'Mime'] = $file->getMimeType();
                }
            }

            $milestone = $athlete->milestones()->create([
                'title' => $data['title'],
                'sport' => $data['sport'],
                'achieved_on' => $data['achievedOn'],
                'body' => $data['body'] ?? null,
                'published_at' => now(),
                'attachments' => $attachments,
                'mentions' => $people->map($this->person(...))->concat($organizations->map($this->organization(...)))->values()->all(),
            ]);
        } catch (Throwable $error) {
            Storage::disk('local')->delete($storedPaths);
            throw $error;
        }

        $recipients = $people->toBase()->concat($organizations->flatMap(fn (Organization $organization) => $organization->admins))
            ->unique('id');
        $notifier->milestoneMentioned($milestone->setRelation('athleteProfile', $athlete), $recipients);

        return $this->resource($milestone)->response()->setStatusCode(201);
    }

    public function show(Request $request, AthleteMilestone $milestone): FeedItemResource
    {
        $this->ensurePublished($milestone);
        $milestone->loadCount(['likes', 'comments']);
        $milestone->liked_by_viewer = $milestone->likes()->whereKey($request->user()->id)->exists();

        return $this->resource($milestone);
    }

    public function media(AthleteMilestone $milestone, string $media): BinaryFileResponse
    {
        $this->ensurePublished($milestone);
        $path = $milestone->attachments[$media.'Path'] ?? null;
        $disk = Storage::disk('local');
        abort_unless($path && $disk->exists($path), 404);

        return response()->file($disk->path($path), [
            'Content-Type' => $milestone->attachments[$media.'Mime'],
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function like(Request $request, AthleteMilestone $milestone): JsonResponse
    {
        $this->ensurePublished($milestone);
        $liked = (bool) $request->validate(['liked' => ['required', 'boolean']])['liked'];
        $key = ['milestone_id' => $milestone->id, 'user_id' => $request->user()->id];
        if ($liked) {
            DB::table('milestone_likes')->insertOrIgnore($key);
        } else {
            DB::table('milestone_likes')->where($key)->delete();
        }

        return response()->json(['data' => ['liked' => $liked, 'likes' => $milestone->likes()->count()]]);
    }

    public function comments(Request $request, AthleteMilestone $milestone): JsonResponse
    {
        $this->ensurePublished($milestone);
        $request->validate(['before' => ['sometimes', 'required', 'integer', 'min:1']]);
        $comments = $milestone->comments()->with('user')
            ->when($request->query('before'), fn ($query, $before) => $query->where('id', '<', $before))
            ->latest('id')->limit(21)->get();

        return response()->json([
            'data' => $comments->take(20)->map($this->comment(...))->values(),
            'next' => $comments->count() > 20 ? (string) $comments[19]->id : null,
        ]);
    }

    public function commentOn(Request $request, AthleteMilestone $milestone): JsonResponse
    {
        $this->ensurePublished($milestone);
        $validated = $request->validate(['body' => ['required', 'string', 'max:1000']]);
        $comment = $milestone->comments()->create(['user_id' => $request->user()->id, 'body' => $validated['body']]);

        return response()->json(['data' => $this->comment($comment->setRelation('user', $request->user()))], 201);
    }

    private function comment(MilestoneComment $comment): array
    {
        return [
            'id' => (string) $comment->id,
            'author' => $this->person($comment->user)['name'] ?: 'Vanguard member',
            'authorAvatarUrl' => $comment->user->avatarUrl(),
            'body' => $comment->body,
            'createdAt' => $comment->created_at->toIso8601String(),
        ];
    }

    private function ensurePublished(AthleteMilestone $milestone): void
    {
        $milestone->loadMissing('athleteProfile');
        abort_unless($milestone->published_at && $milestone->athleteProfile?->isPublished(), 404);
    }

    private function resource(AthleteMilestone $milestone): FeedItemResource
    {
        return new FeedItemResource(['kind' => 'MILESTONE', 'occurredAt' => $milestone->published_at, 'model' => $milestone]);
    }

    /** @return array{kind: string, id: string, name: string, href: null} */
    private function person(User $user): array
    {
        $lastInitial = $user->last_name ? ' '.mb_substr($user->last_name, 0, 1).'.' : '';

        return ['kind' => 'person', 'id' => (string) $user->id, 'name' => $user->first_name.$lastInitial, 'href' => null];
    }

    /** @return array{kind: string, id: string, name: string, href: string} */
    private function organization(Organization $organization): array
    {
        return ['kind' => 'organization', 'id' => (string) $organization->id, 'name' => $organization->name, 'href' => "/orgs/{$organization->slug}"];
    }
}
