<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * The signed-in user's profile picture. The browser crops and resizes it before upload, because the server has no
 * image library; here it is only validated, stored privately and served through signed links.
 */
class AvatarController extends Controller
{
    /**
     * Content types by stored file extension. Only these formats are ever accepted.
     *
     * @var array<string, string>
     */
    private const CONTENT_TYPES = [
        'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg',
        'png' => 'image/png',
        'webp' => 'image/webp',
    ];

    /**
     * Upload a new picture, replacing (and deleting) the previous one.
     */
    public function store(Request $request): UserResource
    {
        $validated = $request->validate([
            'avatar' => [
                'required',
                'file',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:5120',
                'dimensions:min_width=64,min_height=64,max_width=4096,max_height=4096',
            ],
        ], [
            'avatar.image' => 'Choose a JPG, PNG or WebP photo.',
            'avatar.mimes' => 'Choose a JPG, PNG or WebP photo.',
            'avatar.max' => 'That photo is larger than 5 MB.',
            'avatar.dimensions' => 'Use a photo between 64 and 4096 pixels on each side.',
        ]);

        $user = $request->user();
        $file = $validated['avatar'];
        $extension = $file->extension() === 'jpeg' ? 'jpg' : $file->extension();
        $path = $file->storeAs("avatars/{$user->id}", Str::random(40).'.'.$extension, User::AVATAR_DISK);
        abort_unless($path, 500, 'The photo could not be saved. Please try again.');

        $previousPath = $user->avatar_path;
        $user->forceFill(['avatar_path' => $path])->save();
        $this->deleteFile($previousPath);

        return new UserResource($user);
    }

    /**
     * Remove the picture; the initials avatar shows again.
     */
    public function destroy(Request $request): UserResource
    {
        $user = $request->user();
        $previousPath = $user->avatar_path;
        $user->forceFill(['avatar_path' => null])->save();
        $this->deleteFile($previousPath);

        return new UserResource($user);
    }

    /**
     * Serve a picture through its signed link. A link to a replaced or removed picture no longer resolves, so the
     * current one can be cached for as long as the browser likes.
     */
    public function show(User $user, string $version): BinaryFileResponse
    {
        $path = $user->avatar_path;
        $disk = Storage::disk(User::AVATAR_DISK);
        $contentType = $path ? (self::CONTENT_TYPES[strtolower(pathinfo($path, PATHINFO_EXTENSION))] ?? null) : null;
        abort_unless($contentType && hash_equals((string) $user->avatarVersion(), $version) && $disk->exists($path), 404);

        return response()->file($disk->path($path), [
            'Content-Type' => $contentType,
            'X-Content-Type-Options' => 'nosniff',
        ])->setPrivate()->setMaxAge(31536000)->setImmutable();
    }

    private function deleteFile(?string $path): void
    {
        if ($path) {
            Storage::disk(User::AVATAR_DISK)->delete($path);
        }
    }
}
