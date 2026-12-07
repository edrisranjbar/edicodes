<?php

use App\Http\Controllers\BlogArticleController;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Route;
use Illuminate\View\Middleware\ShareErrorsFromSession;

// The frontend proxy forwards only article-detail routes here.
Route::get('/blog/{slug}', BlogArticleController::class)
    ->where('slug', '[^/]+')
    ->withoutMiddleware([StartSession::class, ShareErrorsFromSession::class, ValidateCsrfToken::class]);
