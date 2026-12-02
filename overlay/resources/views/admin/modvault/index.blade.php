@extends('layouts.admin')

@section('title')
    ModVault Settings
@endsection

@section('content-header')
    <h1>ModVault<small>Configure plugin and mod catalog providers</small></h1>
@endsection

@section('content')
@if (session('success'))
    <div class="alert alert-success alert-dismissible">
        <button type="button" class="close" data-dismiss="alert" aria-hidden="true">&times;</button>
        {{ session('success') }}
    </div>
@endif
<div class="row">
    <div class="col-md-8">
        <form action="{{ route('admin.modvault.update') }}" method="POST">
            @csrf
            <div class="box box-primary">
                <div class="box-header with-border">
                    <h3 class="box-title">Catalog Providers</h3>
                </div>
                <div class="box-body">
                    @foreach(['modrinth' => 'Modrinth (Mods, Plugins, Datapacks, Modpacks)', 'hangar' => 'Hangar (Paper, Velocity, Waterfall)', 'spiget' => 'Spiget (SpigotMC Plugins)'] as $key => $label)
                        @php($isEnabled = !empty($providers[$key]['enabled']))
                        <div class="form-group">
                            <label class="control-label" style="display:block; margin-bottom: 6px;">{{ $label }}</label>
                            <div class="btn-group" data-toggle="buttons">
                                <label class="btn btn-primary {{ $isEnabled ? 'active' : '' }}">
                                    <input type="radio" name="providers[{{ $key }}]" value="1" autocomplete="off" {{ $isEnabled ? 'checked' : '' }}> Enabled
                                </label>
                                <label class="btn btn-default {{ !$isEnabled ? 'active' : '' }}">
                                    <input type="radio" name="providers[{{ $key }}]" value="0" autocomplete="off" {{ !$isEnabled ? 'checked' : '' }}> Disabled
                                </label>
                            </div>
                        </div>
                    @endforeach
                </div>
                <div class="box-header with-border">
                    <h3 class="box-title">Egg Loader Overrides</h3>
                </div>
                <div class="box-body">
                    <p class="text-muted">Leave blank to auto-detect loader from egg name and startup command.</p>
                    @foreach($eggs as $egg)
                        <div class="form-group">
                            <label>{{ $egg->name }}</label>
                            <select name="egg_overrides[{{ $egg->id }}]" class="form-control">
                                <option value="">Auto-detect</option>
                                @foreach(['paper', 'purpur', 'spigot', 'velocity', 'bungeecord', 'fabric', 'forge', 'neoforge', 'quilt'] as $loader)
                                    <option value="{{ $loader }}" {{ ($eggOverrides[(string) $egg->id] ?? '') === $loader ? 'selected' : '' }}>
                                        {{ ucfirst($loader) }}
                                    </option>
                                @endforeach
                            </select>
                        </div>
                    @endforeach
                </div>
                <div class="box-footer">
                    <button type="submit" class="btn btn-primary pull-right">Save Changes</button>
                </div>
            </div>
        </form>
    </div>
    <div class="col-md-4">
        <div class="box">
            <div class="box-header with-border">
                <h3 class="box-title">Cache Maintenance</h3>
            </div>
            <div class="box-body">
                <p>Clear cached Modrinth, Hangar, and Spiget responses.</p>
                <form action="{{ route('admin.modvault.cache') }}" method="POST">
                    @csrf
                    <button type="submit" class="btn btn-default btn-block">Clear Provider Cache</button>
                </form>
            </div>
        </div>
    </div>
</div>
@endsection
