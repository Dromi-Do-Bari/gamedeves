# Vesper · Surface materials

[Poly Haven](https://polyhaven.com/license) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

The files in `archive-textures` embed the original 1K JPEG diffuse, OpenGL normal and roughness maps as data URLs. The full-resolution files have stayed outside the APK since 0.17.0.

- [asphalt_02](https://polyhaven.com/a/asphalt_02) · Rob Tuytel
- [concrete_panels](https://polyhaven.com/a/concrete_panels) · Amal Kumar
- [concrete_pavement_02](https://polyhaven.com/a/concrete_pavement_02) · Charlotte Baglioni
- [metal_plate_02](https://polyhaven.com/a/metal_plate_02) · Rob Tuytel
- [exterior_wall_cladding_02](https://polyhaven.com/a/exterior_wall_cladding_02) · Charlotte Baglioni

## Flight surfaces · 0.23.0

Run `node vesper/pack-surfaces.mjs` with Node.js and ImageMagick 6 with WebP support to reproduce `src/main/assets/art/surface.js`. It embeds two 512 × 512 WebP atlases. At the top are asphalt_02 and exterior_wall_cladding_02. The lower row contains concrete_panels and metal_plate_02. The pavement source is archival only.

Each material occupies 256 × 256 pixels. The first atlas stores base colour. The second uses lossless RGB for OpenGL tangent-space normal X, normal Y and roughness. The shader uses the slope to perturb the geometric normal and normalises the result. Metalness is a scalar for each surface. GGX specular, Smith masking and Schlick Fresnel run alongside the existing stylised shading. Rain dampens the normal perturbation and reduces roughness. No external textures are requested in flight.

## Atmosphere and street art · 0.7.0

Two additional [Poly Haven CC0](https://polyhaven.com/license) panoramas supply the sky and highlights on reflective surfaces. They were tone mapped from Radiance HDR to JPEG before packaging.

- [Industrial Sunset (Pure Sky)](https://polyhaven.com/a/industrial_sunset_puresky) by Sergej Majboroda and Jarod Guest. The game uses a 3072 × 900 sky crop of the 4K panorama.
- [Shanghai Bund](https://polyhaven.com/a/shanghai_bund) by Greg Zaal. The game uses the 2K panorama as an environment map.

The shopfronts, architectural surfaces and billboard illustrations are original game texture sheets generated with OpenAI image generation. They are applied to the three-dimensional scene at runtime. The five embedded texture sheets in `src/main/assets/art/` load without a network request. Each file calls `cityMap(key, dataURL)`. The rows of `arcade` are individual storefronts. The four quadrants of `towers` contain office windows, apartment balconies, machinery and cladding. Each quadrant of `neon` contains an advertisement.

## FM 73.1 · 0.18.0

The portrait of Mira in `src/main/assets/mira.webp` is an original illustration generated for Vesper with OpenAI image generation. The game places the portrait beside live dialogue and controls. The portrait works offline.

## Night shift · 0.19.0

The title artwork in `src/main/assets/title.webp` is an original illustration of Mira and the flying car created for Vesper using OpenAI image generation. The game draws the wordmark, loading progress and controls separately.

The original Russian voice lines, instrumental score, ambience and effects were generated for this game using Sound. The edited takes are packed into two local Vorbis streams in `src/main/assets/sound/bank.js`. The two music sections loop in sync. Web Audio mixes the clips with procedural engine, wind, siren and event sounds. Playback requires neither network nor microphone access.

## Mira on air · 0.21.0

The eight original illustrations in `src/main/assets/comic/` and four new billboard designs were generated for Vesper using OpenAI image generation. The game crops two WebP sheets into panels and draws the captions, speech balloons, gutters and number plate at runtime. The WebP atlas in `art/neon.js` combines the new and earlier billboard illustrations.

All 22 Russian cues were revoiced using the same original synthetic Mira voice in Sound. The edited takes retain their breaths and pauses. The game ships the mixed clips with the existing effects, ambience and score. Only the finished audio is needed for offline playback.

## The double · 0.22.0

The offline prologue combines original rendered 3D vehicle and harbour shots with two generated close-ups of Mira. The game character was described in text for Grok Imagine 1.5 via Magnific. The second take uses a frame of the first for continuity. The studio source takes are silent and were cropped and scaled for the edit. The harbour environment was generated with OpenAI image generation. See [production sources](../cinema/).

The dialogue and music are from the game's original Sound bank. The effects mix uses rain, engine and radio samples from the same bank and procedural flybys, sirens and scanner sounds. The movie in the APK carries only the effects. Russian dialogue and music are mixed at runtime. Personal race tracks are session-local and are never included in the repository or release.
