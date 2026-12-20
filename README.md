# Author Hub 2

A calm, local-first writing studio styled with real WebGL Liquid Glass optics (`@ybouane/liquidglass`) for organizing chapters, characters, worldbuilding, magic systems, and plot outlines.

## Features

- Apple-inspired Liquid Glass interface powered by `@ybouane/liquidglass` multi-pass WebGL shaders (refraction, blur, chromatic aberration, Fresnel rim, and dome bevel lighting)
- Self-hosted TinyMCE 6.8 editor with 29 Core Editing, Productivity, and Document Organization plugins
- Nested folders and notes saved automatically in the browser (`localStorage`)
- Dark and light glass themes with matching ambient silk wallpapers
- Instant search across note titles and contents
- Export and import full JSON backups locally
- Portable Google Drive sync using client-side Google Identity Services (no API key or client secret required)

## Enabling Google Drive Sync (After Porting to GitHub)

Author Hub 2 runs fully locally out of the box. When deploying this repository to your own host (such as Vercel, Netlify, or GitHub Pages):

1. In [Google Cloud Console](https://console.cloud.google.com/), create or select a project and enable the **Google Drive API**.
2. Configure the **OAuth consent screen** (External) and add the scope `https://www.googleapis.com/auth/drive.file`.
3. Create an **OAuth 2.0 Client ID** of type **Web application** and add your local/deployed origins (for example `http://localhost:3000` and `https://your-domain.com`) to **Authorized JavaScript origins**.
4. Optionally override the public client ID by setting `VITE_GOOGLE_CLIENT_ID` in your `.env` file or hosting provider's build environment variables:

```env
VITE_GOOGLE_CLIENT_ID="your-client-id.apps.googleusercontent.com"
```

No client secret and no Google API key are needed—each user signs in directly in the browser and their access token is kept strictly in memory.
