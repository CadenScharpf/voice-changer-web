# VoiceChanger web demo 0.2.0

![Voice studio with the Robot preset, playable sample and voice controls](docs/studio.png)

An interactive browser demo of [VoiceChanger for Windows](https://github.com/CadenScharpf/VoiceChanger). Play the sample, record up to 30 seconds, or choose a local audio file up to 20 MB and 30 seconds. Download the result as a mono 48 kHz WAV or add it directly to the soundboard.

## Try the same phrase with different voices

1. Choose **Record** or **Upload**, then switch between **Sample** and **My clip**. The latest successful recording or upload replaces My clip. A cancelled recording or invalid file leaves the previous clip available.
2. Select an effect and adjust pitch, mix and volume. Each effect remembers its adjustments while the page is open. The pitch slider accounts for the preset’s built-in shift so the total stays between −12 and +12 semitones. At 0% mix, the original voice passes through.
3. Loop the clip and press **O** to switch between the effect and the original at the same playback position. Use **Save tuning** to name a combination of effect and settings, then choose a number from **1–9**. Press that number in Voice studio or tap the [saved tuning below the sliders](docs/mobile.png) to apply it to any clip. You can save multiple variations of the same effect.
4. Choose **Add to board** to copy the current mix into the first empty pad. When **Hear original** is on, both the pad and WAV use the original voice at the selected volume. In Soundboard, **1–9** play pads and **Escape** stops them. Up to four sounds can play together.

All audio processing happens on the visitor’s device. **Discard clip** removes My clip from Voice studio. Copies on the board stay until removed separately. Reloading or closing the page clears recordings, uploads and custom pads. Only named tunings and their shortcuts are saved in local browser storage. Microphone capture requires HTTPS or localhost and starts on request.

The browser presets approximate the desktop effects in a Web Worker. Live Discord routing, the game overlay, global shortcuts and local RVC models are Windows app features.

The sample is an original spoken line generated with Sound, downmixed to mono. Applause, Buzzer and Spring come from the desktop app’s [starter pads](https://github.com/CadenScharpf/VoiceChanger/tree/b4383efaff8c0adb8dcbdad74de84138ba625735/assets/pads). See the [artwork notes](docs/artwork.md) for the ImageGen prompts.

## Run locally

The pnpm and Turborepo workspace uses Node 24, React, TanStack Start and Router, Vite and Nitro. nginx serves the production container over the private Compose network. The demo needs no application credentials or database.

```sh
docker compose --env-file .env.example up -d --build --wait
bash scripts/smoke-production.sh http://127.0.0.1:18450
```

Open [About](http://127.0.0.1:18450), [Voice studio](http://127.0.0.1:18450/?tab=studio), or [Soundboard](http://127.0.0.1:18450/?tab=soundboard). Stop the local stack with `docker compose --env-file .env.example down`. Run shell scripts with Git Bash on Windows.

For native development, install Node 24 and pnpm 11.25.0. Run `pnpm install --frozen-lockfile` and `pnpm dev`, then open [Vite on port 3000](http://localhost:3000).

For Docker development, copy `.env.example` to `.env` and reopen in the VS Code devcontainer. The workspace installs dependencies and starts Vite. nginx forwards the local port to the workspace. The Vite log is `/tmp/voice-changer-vite.log`. For a terminal-only setup, run `bash docker.workspace.sh pnpm install --frozen-lockfile`, then `bash docker.workspace.sh pnpm dev`. Stop the local production stack first or use a different Compose project and port in `.env`.

### Local certificate authorities

If a TLS inspection product makes the package registry unreachable, use its trusted public root certificate. Native Node 24 supports `NODE_USE_SYSTEM_CA=1` when the root is installed in Windows. Docker builds accept an optional BuildKit secret named `build-ca`. Keep the PEM and override in the ignored `.local/` directory. The example below is for a production image on a development machine.

```yaml
# .local/compose.ca.yml
services:
  web:
    build:
      secrets: [build-ca]
secrets:
  build-ca:
    file: ./.local/build-ca.pem
```

```sh
docker compose --env-file .env.example -f docker-compose.yml -f .local/compose.ca.yml up -d --build --wait
```

For a Docker workspace behind the same proxy, apply the build secret to the workspace service instead, and set its `NODE_EXTRA_CA_CERTS` environment variable to `/app/.local/build-ca.pem` for pnpm inside the mounted checkout.

## Verification

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm build
pnpm test:ingress
pnpm exec playwright install chromium
pnpm test:e2e
```

The ingress check validates the merged Compose configuration without starting HomeLab. Playwright expects the production stack at `http://127.0.0.1:18450` unless `BASE_URL` is set. It uses Chromium’s simulated microphone. Smoke checks verify `/health`, both server-rendered views, bundles, artwork and audio through nginx.

## HomeLab rollout

[Verification CI](.github/workflows/verify.yml) checks pushes and pull requests. After a successful push to main, the pinned monorepo promotion workflow fast-forwards production to the tested commit if main has not advanced. Hosting credentials stay on the deployment host.

1. Review [the proposed registry entry](docs/homelab-app.json). The proposed repository is `CadenScharpf/voice-changer-web` and the proposed hostname is `voice-changer.cadenscharpf.com`. Confirm both before onboarding. The proposal disables public routing and automatic deployment.
2. Once a tested production branch is available, use the [HomeLab application registry](https://github.com/CadenScharpf/WindowsHomeLab/blob/main/docs/application-registry.md) to register the entry in a development checkout, regenerate the edge snapshot and promote the reviewed changes.
3. Follow the [central deployment runbook](https://github.com/CadenScharpf/WindowsHomeLab/blob/main/docs/central-deployment.md) to prepare the dedicated production clone and its ignored `.env.production` from `.env.production.example`. Use central initialization to prepare the first revision privately. Only the project gateway joins `homelab-ingress`, as `voice-changer-gateway:80`. The ingress override removes all host ports.
4. Enable the reviewed route, configure the existing shared tunnel for the exact hostname, then verify the public origin with the central deployer and `bash scripts/smoke-production.sh https://voice-changer.cadenscharpf.com`. Check microphone permissions and WAV export over HTTPS. Enable central polling after public verification. Keep recovery and rollback under the central HomeLab task.

For a separate private rehearsal on a host with the shared network, use `VOICE_CHANGER_ENV_FILE=.env.production bash build.prod.sh --ingress`. Keep this rehearsal separate from any centrally managed deployment and avoid alias collisions.
