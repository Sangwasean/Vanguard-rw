<?php

namespace App\Http\Controllers\Account;

use App\Enums\NotificationCategory;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Which notification categories are also sent by email. In-app notifications are always on.
 */
class NotificationPreferenceController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json(['data' => $request->user()->notificationPreferences()]);
    }

    public function update(Request $request): JsonResponse
    {
        $rules = [];
        foreach (NotificationCategory::cases() as $category) {
            $rules[$category->value] = ['sometimes', 'array:email'];
            $rules["{$category->value}.email"] = ['required_with:'.$category->value, 'boolean'];
        }

        $validated = $request->validate($rules);
        $user = $request->user();
        $preferences = $user->notificationPreferences();

        foreach ($validated as $category => $choice) {
            $preferences[$category]['email'] = (bool) $choice['email'];
        }

        $user->notification_preferences = $preferences;
        $user->save();

        return response()->json(['data' => $user->notificationPreferences()]);
    }
}
