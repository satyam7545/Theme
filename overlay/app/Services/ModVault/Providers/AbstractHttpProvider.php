<?php

namespace Pterodactyl\Services\ModVault\Providers;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Shared HTTP client, caching, and error handling for ModVault providers.
 */
abstract class AbstractHttpProvider implements AddonProviderInterface
{
    protected function client(): PendingRequest
    {
        return Http::timeout(15)
            ->retry(2, 400, throw: false)
            ->withHeaders([
                'User-Agent' => config('modvault.user_agent', 'ModVault-Pterodactyl/1.0.0'),
                'Accept' => 'application/json',
            ]);
    }

    protected function cached(string $cacheKey, callable $callback, ?int $ttlSeconds = null): mixed
    {
        $ttl = $ttlSeconds ?? (int) config('modvault.cache_ttl_seconds', 300);

        return Cache::remember("modvault:{$this->key()}:{$cacheKey}", $ttl, $callback);
    }

    protected function assertOk(Response $response, string $context): array
    {
        if ($response->status() === 429) {
            $retryAfter = $response->header('Retry-After') ?: '30';
            throw new RuntimeException(
                "{$this->key()} rate limit reached while {$context}. Wait {$retryAfter} seconds or switch providers."
            );
        }

        if ($response->failed()) {
            throw new RuntimeException(
                "{$this->key()} returned HTTP {$response->status()} while {$context}."
            );
        }

        return $response->json() ?? [];
    }
}
