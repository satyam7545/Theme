<?php

namespace Pterodactyl\Jobs\ModVault;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Pterodactyl\Models\Server;
use Pterodactyl\Services\ModVault\ModpackInstallerService;

class InstallModpackJob implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public int $timeout = 600;

    public function __construct(
        private int $serverId,
        private string $archivePath,
        private bool $cleanInstall,
        private string $jobId,
        private ?int $userId = null
    ) {
    }

    public function handle(ModpackInstallerService $installer): void
    {
        $server = Server::query()->findOrFail($this->serverId);

        try {
            $installer->installFromArchive(
                $server,
                $this->archivePath,
                $this->cleanInstall,
                $this->jobId,
                $this->userId
            );
        } catch (\Throwable $e) {
            $installer->updateProgress($this->serverId, $this->jobId, 'failed', 0, $e->getMessage());
        } finally {
            if (is_file($this->archivePath)) {
                @unlink($this->archivePath);
            }
        }
    }
}
