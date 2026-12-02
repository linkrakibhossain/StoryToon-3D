# Building a Real Windows Installer (.exe) for 3D Cartoon Voice Animator

Google AI Studio runs inside a Linux web preview container, which cannot directly compile or host a native ~100 MB Windows Electron/NSIS `.exe` installer. Because we never add fake download buttons, this project includes a complete, ready-to-build **Electron Windows Desktop configuration** inside the `desktop/` folder so you can generate a real `.exe` installer for free.

Once built, the `.exe` installer installs **3D Cartoon Voice Animator** into `Program Files`, creates Desktop and Start Menu shortcuts, and runs offline like any standard Windows desktop program with all 3D characters, voice upload, animation, and video export features intact.

---

## Method 1: Build the `.exe` Directly on Your Windows PC (Free)

### Prerequisites
- **Node.js (v20 or newer)** installed on Windows: https://nodejs.org

### Steps (Windows PowerShell / Command Prompt)
1. Download/export the project folder from AI Studio (or clone your GitHub repo) to your Windows PC.
2. Open **PowerShell** inside the project root folder and build the 3D web app:
   ```powershell
   npm install
   npm run build
   ```
3. Copy the built `dist` folder into `desktop\web-dist`:
   ```powershell
   Remove-Item -Recurse -Force -ErrorAction SilentlyContinue desktop\web-dist
   Copy-Item -Recurse -Force dist desktop\web-dist
   ```
4. Build the Windows `.exe` installer:
   ```powershell
   cd desktop
   npm install
   npm run dist:win
   ```
5. Find your real Windows installer at:
   `desktop\release\3D Cartoon Voice Animator Setup 1.0.0.exe`

Double-click the `.exe` to install and launch it as a normal Windows desktop application.

---

## Method 2: Build the `.exe` for Free via GitHub Actions (No Local Tools Needed)

This repository includes `.github/workflows/build-windows-exe.yml`.

1. Push this project to a free **GitHub** repository.
2. Open the **Actions** tab on GitHub, select **Build Windows Installer (.exe)**, and click **Run workflow**.
3. When the `windows-latest` job finishes (~2 minutes), download **3D-Cartoon-Voice-Animator-Windows-Installer** from the **Artifacts** section—it contains the compiled `.exe` installer ready to run on any Windows 10/11 PC.
