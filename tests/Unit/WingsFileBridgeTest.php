<?php

namespace Tests\Unit\ModVault;

use PHPUnit\Framework\TestCase;
use Pterodactyl\Services\ModVault\WingsFileBridge;
use Pterodactyl\Repositories\Wings\DaemonFileRepository;

class WingsFileBridgeTest extends TestCase
{
    public function testSanitizeFilenameStripsTraversalAndEnforcesExtension(): void
    {
        $repo = $this->createMock(DaemonFileRepository::class);
        $bridge = new WingsFileBridge($repo);

        $this->assertSame('LuckPerms-5.4.jar', $bridge->sanitizeFilename('../../LuckPerms 5.4.jar'));
        $this->assertSame('custom-plugin.jar', $bridge->sanitizeFilename('custom-plugin'));
        $this->assertSame('plugin.jar.disabled', $bridge->sanitizeFilename('plugin.jar.disabled'));
    }
}
