<?php

namespace App\Http\Controllers;

use App\Http\Resources\AthleteProfileResource;
use App\Models\AthleteProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ShortlistController extends Controller
{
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
