<?php

namespace Pterodactyl\Services\ModVault\Providers;

use InvalidArgumentException;
use Pterodactyl\Models\ModVault\Setting;

class ProviderRegistry
{
    /** @var array<string, AddonProviderInterface> */
    private array $providers;

    public function __construct(
        ModrinthProvider $modrinth,
        HangarProvider $hangar,
        SpigetProvider $spiget
    ) {
        $this->providers = [
            'modrinth' => $modrinth,
            'hangar' => $hangar,
            'spiget' => $spiget,
        ];
    }

    public function get(string $key): AddonProviderInterface
    {
        if (!isset($this->providers[$key])) {
            throw new InvalidArgumentException("Unknown ModVault provider: {$key}");
        }

        if (!$this->isEnabled($key)) {
            throw new InvalidArgumentException("Provider {$key} is disabled by the panel administrator.");
        }

        return $this->providers[$key];
    }

    public function isEnabled(string $key): bool
    {
        $overrides = Setting::getValue('providers', []);
        if (isset($overrides[$key]['enabled'])) {
            return (bool) $overrides[$key]['enabled'];
        }

        return (bool) config("modvault.providers.{$key}.enabled", true);
    }

    /**
     * @return array<int, string>
     */
    public function enabledKeys(): array
    {
        return array_values(array_filter(
            array_keys($this->providers),
            fn (string $key) => $this->isEnabled($key)
        ));
    }
}
