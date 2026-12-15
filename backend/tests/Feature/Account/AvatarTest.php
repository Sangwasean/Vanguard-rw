<?php

use App\Enums\Role;
use App\Models\AthleteProfile;
use App\Models\ContactRequest;
use App\Models\Conversation;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * A real PNG of the given size, built without GD. `$padding` bytes of text metadata make it as large as needed.
 */
function avatarUpload(int $width = 128, int $height = 128, int $padding = 0, string $name = 'me.png'): UploadedFile
{
    $chunk = fn (string $type, string $data): string => pack('N', strlen($data)).$type.$data.pack('N', crc32($type.$data));
    $rows = str_repeat("\0".str_repeat("\x22\x8b\x4c", $width), $height);
    $png = "\x89PNG\r\n\x1a\n"
        .$chunk('IHDR', pack('NNCCCCC', $width, $height, 8, 2, 0, 0, 0))
        .($padding > 0 ? $chunk('tEXt', 'Comment'."\0".str_repeat('x', $padding)) : '')
        .$chunk('IDAT', gzcompress($rows))
        .$chunk('IEND', '');

    return UploadedFile::fake()->createWithContent($name, $png);
}

beforeEach(function () {
    Storage::fake(User::AVATAR_DISK);
});

it('stores an uploaded photo privately and serves it through a signed link', function () {
    $user = User::factory()->withRole(Role::Scout)->create();

    $url = $this->withToken(bearerFor($user))
        ->post('/api/v1/me/avatar', ['avatar' => avatarUpload()], ['Accept' => 'application/json'])
        ->assertOk()
        ->assertJsonPath('data.id', $user->id)
        ->json('data.avatar_url');

    $path = $user->fresh()->avatar_path;
    expect($url)->toBeString()
        ->and($path)->toStartWith("avatars/{$user->id}/")
        ->and($url)->toContain($user->fresh()->avatarVersion());
    Storage::disk(User::AVATAR_DISK)->assertExists($path);

    $this->get($url)
        ->assertOk()
        ->assertHeader('Content-Type', 'image/png')
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('Cache-Control', 'immutable, max-age=31536000, private');

    $this->withToken(bearerFor($user))->getJson('/api/v1/me')->assertJsonPath('data.avatar_url', $url);
});

it('deletes the previous photo when it is replaced, so its link stops working', function () {
    $user = User::factory()->guardian()->create();
    $token = bearerFor($user);

    $firstUrl = $this->withToken($token)->post('/api/v1/me/avatar', ['avatar' => avatarUpload()], ['Accept' => 'application/json'])->json('data.avatar_url');
    $firstPath = $user->fresh()->avatar_path;

    $secondUrl = $this->withToken($token)->post('/api/v1/me/avatar', ['avatar' => avatarUpload(256, 256)], ['Accept' => 'application/json'])
        ->assertOk()
        ->json('data.avatar_url');

    expect($secondUrl)->not->toBe($firstUrl);
    Storage::disk(User::AVATAR_DISK)->assertMissing($firstPath);
    Storage::disk(User::AVATAR_DISK)->assertExists($user->fresh()->avatar_path);
    $this->get($firstUrl)->assertNotFound();
    $this->get($secondUrl)->assertOk();
});

it('lets every account type set a profile photo', function (Role $role) {
    $user = User::factory()->withRole($role)->create();

    $url = $this->withToken(bearerFor($user))
        ->post('/api/v1/me/avatar', ['avatar' => avatarUpload()], ['Accept' => 'application/json'])
        ->assertOk()
        ->json('data.avatar_url');

    expect($url)->toBeString()->and($user->fresh()->avatar_path)->not->toBeNull();
    $this->get($url)->assertOk()->assertHeader('Content-Type', 'image/png');
})->with(Role::cases());

it('removes the photo', function () {
    $user = User::factory()->withRole(Role::Coach)->create();
    $token = bearerFor($user);
    $url = $this->withToken($token)->post('/api/v1/me/avatar', ['avatar' => avatarUpload()], ['Accept' => 'application/json'])->json('data.avatar_url');
    $path = $user->fresh()->avatar_path;

    $this->withToken($token)->deleteJson('/api/v1/me/avatar')
        ->assertOk()
        ->assertJsonPath('data.avatar_url', null);

    expect($user->fresh()->avatar_path)->toBeNull();
    Storage::disk(User::AVATAR_DISK)->assertMissing($path);
    $this->get($url)->assertNotFound();
});

it('rejects files that are not a JPG, PNG or WebP photo, or are too large', function (Closure $file, string $message) {
    $user = User::factory()->guardian()->create();

    $this->withToken(bearerFor($user))
        ->post('/api/v1/me/avatar', ['avatar' => $file()], ['Accept' => 'application/json'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['avatar' => $message]);

    expect($user->fresh()->avatar_path)->toBeNull();
    expect(Storage::disk(User::AVATAR_DISK)->allFiles())->toBeEmpty();
})->with([
    'a GIF' => [fn () => UploadedFile::fake()->createWithContent('me.gif', base64_decode('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7')), 'Choose a JPG, PNG or WebP photo.'],
    'a script' => [fn () => UploadedFile::fake()->createWithContent('me.php', '<?php echo 1;'), 'Choose a JPG, PNG or WebP photo.'],
    'a script named like a photo' => [fn () => UploadedFile::fake()->createWithContent('me.png', '<?php echo 1;'), 'Use a photo between 64 and 4096 pixels on each side.'],
    'over 5 MB' => [fn () => avatarUpload(padding: 5300 * 1024), 'That photo is larger than 5 MB.'],
    'too small' => [fn () => avatarUpload(16, 16), 'Use a photo between 64 and 4096 pixels on each side.'],
]);

it('rejects tampered links', function () {
    $user = User::factory()->guardian()->create();
    $other = User::factory()->guardian()->create();
    $url = $this->withToken(bearerFor($user))->post('/api/v1/me/avatar', ['avatar' => avatarUpload()], ['Accept' => 'application/json'])->json('data.avatar_url');

    $this->get(str_replace("/users/{$user->id}/", "/users/{$other->id}/", $url))->assertForbidden();
    $this->get(preg_replace('/signature=[0-9a-f]+/', 'signature='.str_repeat('0', 64), $url))->assertForbidden();
    $this->get(strtok($url, '?'))->assertForbidden();
});

it('deletes the photo with the account', function () {
    $user = User::factory()->guardian()->create();
    $token = bearerFor($user);
    $this->withToken($token)->post('/api/v1/me/avatar', ['avatar' => avatarUpload()], ['Accept' => 'application/json'])->assertOk();
    $path = $user->fresh()->avatar_path;

    $this->withToken($token)->deleteJson('/api/v1/me', ['password' => 'password'])->assertNoContent();

    Storage::disk(User::AVATAR_DISK)->assertMissing($path);
});

it('shows the other participant’s photo in conversations', function () {
    $athlete = AthleteProfile::factory()->aged(14)->create();
    $club = User::factory()->withRole(Role::OrgAdmin)->create();
    Conversation::factory()->create([
        'contact_request_id' => ContactRequest::factory()->for($athlete)->create(['requester_id' => $club->id, 'status' => 'APPROVED'])->id,
    ]);
    $url = $this->withToken(bearerFor($club))->post('/api/v1/me/avatar', ['avatar' => avatarUpload()], ['Accept' => 'application/json'])->json('data.avatar_url');

    resetAuth();

    $this->withToken(bearerFor($athlete->owner))
        ->getJson('/api/v1/conversations')
        ->assertOk()
        ->assertJsonPath('data.0.with.avatarUrl', $url);
});

it('keeps a guardian’s photo from a requester until contact is approved', function () {
    $athlete = AthleteProfile::factory()->aged(14)->create();
    $club = User::factory()->withRole(Role::OrgAdmin)->create();
    $request = ContactRequest::factory()->for($athlete)->create(['requester_id' => $club->id]);
    $url = $this->withToken(bearerFor($athlete->owner))->post('/api/v1/me/avatar', ['avatar' => avatarUpload()], ['Accept' => 'application/json'])->json('data.avatar_url');

    resetAuth();
    $token = bearerFor($club);
    $this->withToken($token)->getJson('/api/v1/contact-requests?box=sent')->assertJsonCount(1, 'data')->assertJsonPath('data.0.guardian.avatarUrl', null);

    $request->forceFill(['status' => 'APPROVED'])->save();
    $this->withToken($token)->getJson('/api/v1/contact-requests?box=sent')->assertJsonPath('data.0.guardian.avatarUrl', $url);
});
