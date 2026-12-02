<?php

namespace Tests\Unit\ModVault;

use PHPUnit\Framework\TestCase;
use Pterodactyl\Services\ModVault\ServerEnvironmentDetector;

class ServerEnvironmentDetectorTest extends TestCase
{
    public function testTargetDirectoryMapsModsAndPlugins(): void
    {
        $detector = new ServerEnvironmentDetector();

        $this->assertSame('/mods', $detector->targetDirectoryForLoader('fabric'));
        $this->assertSame('/mods', $detector->targetDirectoryForLoader('forge'));
        $this->assertSame('/mods', $detector->targetDirectoryForLoader('neoforge'));
        $this->assertSame('/plugins', $detector->targetDirectoryForLoader('paper'));
        $this->assertSame('/plugins', $detector->targetDirectoryForLoader('velocity'));
    }
}
