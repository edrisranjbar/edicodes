<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use App\Http\Resources\CommentResource;

class PostResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        // Public visibility takes effect at the scheduled time, even before the scheduler updates the row.
        $status = $this->resource->effectivePublicationStatus();

        return [
            'id' => $this->id,
            'title' => $this->title,
            'slug' => $this->slug,
            'summary' => $this->summary,
            'status' => $status,
            'stored_status' => $this->when($request->is('api/admin/posts/*'), $this->status),
            'meta_title' => $this->meta_title,
            'meta_description' => $this->meta_description,
            'content' => $this->content,
            'image' => $this->image,
            'published' => $status === 'published',
            'published_at' => $this->published_at,
            'category' => new CategoryResource($this->whenLoaded('category')),
            'comments' => CommentResource::collection($this->whenLoaded('approvedComments')),
            'comments_count' => $this->whenCounted('approvedComments'),
            'unique_viewers_count' => $this->whenHas('unique_viewers_count', fn ($count) => (int) $count),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
