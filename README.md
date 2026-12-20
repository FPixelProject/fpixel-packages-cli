# fpixel-packages-cli

CLI-tooling voor het scaffolden, EULA-veilig valideren, hashen (SHA-256) en publiceren van FPixel v3 packages naar `fpixel-packages-registry`.

## Commando's

```bash
npm install
npm run build

# Nieuw package scaffolden
node dist/cli.js create --id my-lua-mod --type mod --version 0.1.0 --target 26.3 --out ./packages/my-lua-mod

# Manifest + EULA-beveiliging valideren (blokkeert Mojang binaries)
node dist/cli.js validate ./packages/my-lua-mod

# SHA-256 berekenen en registry.json bijwerken
node dist/cli.js publish ./packages/my-lua-mod --registry ../fpixel-packages-registry
```

## EULA-bescherming
`validate` en `publish` weigeren automatisch verboden Mojang-bestanden (`client.jar`, `server.jar`, `minecraft*.jar`, `*.class`, `assets/objects`). Base-packages bevatten uitsluitend een officiële Mojang manifest-verwijzing (`version_id`, `manifest_url`, `patch_hooks`).
