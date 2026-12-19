<?php

namespace App\Http\Controllers;

use App\Models\Post;
use App\Services\BlogArticleRenderer;
use Illuminate\Http\Response;
use Throwable;

class BlogArticleController extends Controller
{
    public function __invoke(string $slug, BlogArticleRenderer $renderer): Response
    {
        try {
            $post = Post::query()->publiclyViewable()->with('category')->where('slug', $slug)->first();
            $html = $renderer->render($slug, $post);

            return response($html, $post ? 200 : 404, [
                'Content-Type' => 'text/html; charset=UTF-8',
                'Cache-Control' => 'private, no-store',
            ]);
        } catch (Throwable $e) {
            report($e);

            return response('<!doctype html><meta charset="UTF-8"><title>سرویس موقتاً در دسترس نیست</title><p lang="fa" dir="rtl">سرویس موقتاً در دسترس نیست. دوباره تلاش کنید.</p>', 503, [
                'Content-Type' => 'text/html; charset=UTF-8',
                'Cache-Control' => 'private, no-store',
                'Retry-After' => '60',
            ]);
        }
    }
}
