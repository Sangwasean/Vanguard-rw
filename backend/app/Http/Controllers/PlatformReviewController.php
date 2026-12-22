<?php

namespace App\Http\Controllers;

use App\Enums\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PlatformReviewController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $input = $request->validate([
            'kind' => ['required', 'in:ABUSE,STAT_DISPUTE'],
            'subject' => ['required', 'string', 'max:240'],
            'details' => ['required', 'string', 'min:10', 'max:4000'],
        ]);
        $id = DB::table('platform_review_cases')->insertGetId([
            ...$input, 'reporter_id' => $request->user()->id, 'created_at' => now(), 'updated_at' => now(),
        ]);

        return response()->json(['data' => ['id' => $id]], 201);
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = DB::table('platform_review_cases')
            ->select(['id', 'kind', 'subject', 'details', 'status', 'resolution', 'created_at']);
        if ($user->hasRole(Role::SuperAdmin)) {
            $query->orderByRaw("CASE WHEN status = 'OPEN' THEN 0 ELSE 1 END");
        } else {
            $query->where('reporter_id', $user->id);
        }

        return response()->json(['data' => $query->latest('id')->paginate(30), 'canReview' => $user->hasRole(Role::SuperAdmin)])
            ->header('Cache-Control', 'private, no-store');
    }

    public function resolve(Request $request, int $id): JsonResponse
    {
        abort_unless($request->user()->hasRole(Role::SuperAdmin), 403);
        $input = $request->validate([
            'status' => ['required', 'in:RESOLVED,DISMISSED'],
            'resolution' => ['required', 'string', 'max:2000'],
        ]);
        $updated = DB::table('platform_review_cases')->where('id', $id)->where('status', 'OPEN')->update([
            ...$input, 'reviewer_id' => $request->user()->id, 'updated_at' => now(),
        ]);
        abort_unless($updated, 409, 'The case is missing or already closed.');

        return response()->json(['data' => ['id' => $id]]);
    }
}
