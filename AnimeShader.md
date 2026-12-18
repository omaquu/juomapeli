# Source and credits
Anime shader: ZaneAtega — https://github.com/ZaneAtega/Three-js-Anime-Shader

Pinned revision: 800868a2c38390ed2087caef41990a55bed0c795. [Fragment shader](https://github.com/ZaneAtega/Three-js-Anime-Shader/blob/800868a2c38390ed2087caef41990a55bed0c795/shaders/fragmentShader.glsl) SHA-256 60429425e80a36853283aee9ea7289f5797e4c750d5972f3370ba24a2334ae63.

[README / License](https://github.com/ZaneAtega/Three-js-Anime-Shader/blob/800868a2c38390ed2087caef41990a55bed0c795/README.md#license): “Just show me what you're making with it! (credits appreciated)”

Keep this acknowledgement and link in project credits. Let the project owner decide what to show the author; do not contact anyone or upload files on their behalf. This is not a claim of MIT terms or permission for unrelated models, texture packs, third-party characters or trademarks.

The local module adapts the directional Fresnel branch (facing × NdotL^exponent, soft threshold), adds a faint fill and combines it with an analytic direct-light ramp. It uses standard Three.js skinning, shadows, fog and output rather than the upstream viewer. The upstream screen-depth rim, face SDF, fringe occlusion, custom light masks, hair-band LUTs and viewer UI are NOT included. For those routes inspect the pinned source, identify required data inputs and render order and use the project's own assets. Never silently substitute unrelated textures.