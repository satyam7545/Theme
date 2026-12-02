<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('modvault_installed_addons', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('server_id');
            $table->string('provider', 32); // modrinth | hangar | spiget | manual
            $table->string('external_id', 128)->nullable();
            $table->string('external_version_id', 128)->nullable();
            $table->string('addon_type', 32)->default('plugin'); // plugin | mod | datapack | modpack
            $table->string('name');
            $table->string('slug')->nullable();
            $table->string('author')->nullable();
            $table->string('icon_url', 512)->nullable();
            $table->string('version_number', 128);
            $table->string('file_path', 512);
            $table->string('file_hash_sha1', 64)->nullable();
            $table->string('file_hash_sha512', 128)->nullable();
            $table->boolean('enabled')->default(true);
            $table->string('source_url', 512)->nullable();
            $table->json('dependencies_json')->nullable();
            $table->string('modpack_id', 128)->nullable();
            $table->unsignedInteger('installed_by')->nullable();
            $table->timestamps();

            $table->foreign('server_id')
                ->references('id')
                ->on('servers')
                ->onDelete('cascade');

            $table->foreign('installed_by')
                ->references('id')
                ->on('users')
                ->nullOnDelete();

            $table->unique(['server_id', 'file_path']);
            $table->index(['server_id', 'provider', 'external_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('modvault_installed_addons');
    }
};
