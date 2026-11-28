<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Notifications\DatabaseNotification;

/**
 * An in-app notification in the shape of the frontend `Notification` type.
 *
 * @mixin DatabaseNotification
 */
class NotificationResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'kind' => $this->data['kind'] ?? 'NEW_MESSAGE',
            'title' => $this->data['title'] ?? '',
            'body' => $this->data['body'] ?? '',
            'href' => $this->data['href'] ?? null,
            'createdAt' => $this->created_at?->toIso8601String(),
            'readAt' => $this->read_at?->toIso8601String(),
        ];
    }
}
