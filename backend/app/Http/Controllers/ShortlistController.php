<?php

namespace App\Http\Controllers;

use App\Http\Resources\AthleteProfileResource;
use App\Http\Resources\Scout\AthleteSummary;
use App\Models\AthleteProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ShortlistController extends Controller
{
    public function named(Request $request): JsonResponse
    {
        abort_unless($request->user()->canSearchAthletes(), 403);
        $lists = DB::table('scout_shortlists')->where('user_id', $request->user()->id)->orderBy('name')->get();
        $members = DB::table('scout_shortlist_athletes')->whereIn('scout_shortlist_id', $lists->pluck('id'))->get();
        $players = AthleteProfile::query()->published()->whereKey($members->pluck('athlete_profile_id')->unique()->all())->with('sports')->get()->keyBy('id');

        return response()->json(['data' => $lists->map(fn ($list): array => [
            'id' => (string) $list->id,
            'name' => $list->name,
            'athletes' => $members->where('scout_shortlist_id', $list->id)->pluck('athlete_profile_id')
                ->filter(fn ($id) => $players->has($id))->map(fn ($id) => AthleteSummary::of($players[$id]))->values(),
        ])])->header('Cache-Control', 'private, no-store');
    }

    public function storeNamed(Request $request): JsonResponse
    {
        abort_unless($request->user()->canSearchAthletes(), 403);
        $name = $request->validate(['name' => ['required', 'string', 'max:80']])['name'];
        $user = $request->user();
        $id = DB::transaction(function () use ($user, $name): int {
            DB::table('users')->where('id', $user->id)->lockForUpdate()->first();
            $lists = DB::table('scout_shortlists')->where('user_id', $user->id);
            abort_if((clone $lists)->where('name', $name)->exists(), 422, 'You already have a shortlist with that name.');
            abort_if($lists->count() >= 25, 422, 'You can keep up to 25 named shortlists.');

            return DB::table('scout_shortlists')->insertGetId(['user_id' => $user->id, 'name' => $name]);
        });

        return response()->json(['data' => ['id' => (string) $id, 'name' => $name, 'athletes' => []]], 201);
    }

    public function updateNamed(Request $request, int $list, int $id): JsonResponse
    {
        abort_unless($request->user()->canSearchAthletes(), 403);
        abort_unless(DB::table('scout_shortlists')->where('user_id', $request->user()->id)->where('id', $list)->exists(), 404);
        $key = ['scout_shortlist_id' => $list, 'athlete_profile_id' => $id];
        $entries = DB::table('scout_shortlist_athletes');
        if ($request->isMethod('delete')) {
            $entries->where($key)->delete();
        } else {
            AthleteProfile::query()->published()->findOrFail($id);
            $entries->insertOrIgnore($key);
        }

        return response()->json(['saved' => true]);
    }

    public function index(Request $request): JsonResponse
    {
        abort_unless($request->user()->canSearchAthletes(), 403);
        $notes = DB::table('shortlist_entries')->where('user_id', $request->user()->id)->pluck('note', 'athlete_profile_id');
        $players = AthleteProfile::query()->published()->whereKey($notes->keys()->all())->with(['sports', 'milestones'])->get();

        return response()->json(['data' => $players->map(fn (AthleteProfile $player): array => [
            'athlete' => (new AthleteProfileResource($player))->resolve($request),
            'note' => $notes[$player->id] ?? '',
        ])])->header('Cache-Control', 'private, no-store');
    }

    public function update(Request $request, int $id): JsonResponse
    {
        abort_unless($request->user()->canSearchAthletes(), 403);
        $key = ['user_id' => $request->user()->id, 'athlete_profile_id' => $id];
        $entries = DB::table('shortlist_entries');
        if ($request->isMethod('delete')) {
            $entries->where($key)->delete();
        } else {
            AthleteProfile::query()->published()->findOrFail($id);
            if ($request->isMethod('patch')) {
                $data = $request->validate(['note' => ['present', 'nullable', 'string', 'max:3000']]);
                abort_unless($entries->where($key)->update(['note' => $data['note']]), 404, 'This athlete is no longer saved.');
            } else {
                $entries->insertOrIgnore($key);
            }
        }

        return response()->json(['saved' => true]);
    }
}
