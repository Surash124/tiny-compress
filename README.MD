# TinyCompress

A high-performance, completely offline mobile utility built with React Native and Expo to compress images locally, preserving device storage without compromising user data privacy.

---

## 📄 Project Overview

### Problem Statement
Modern smartphone cameras generate high-resolution images that rapidly consume local storage. Existing mobile compression utilities often require active internet connectivity, uploading sensitive user media to external cloud servers. This introduces critical data privacy vulnerabilities, exposes user habits, and consumes unnecessary network bandwidth.

### Aims & Objectives
* **Data Privacy:** Execute all media compression 100% locally on the device client with zero external server dependencies or API tracking.
* **Storage Optimization:** Significantly reduce image file sizes (up to 70-80%) while maintaining optimal visual clarity.
* **Performance:** Deliver near-instantaneous rendering and processing using optimized native mobile modules.
* **Minimalist UX:** Provide a clean, direct, and ad-free single-screen interface tailored for utility optimization.

---

## 🛠️ Tech Stack & Tools

* **Framework:** React Native (Expo SDK)
* **Styling Layout:** NativeWind (Tailwind CSS Engine)
* **Native Modules:** 
  * `expo-media-library` (Dynamic asset permissions & gallery integration)
  * `expo-file-system` (Local caching and internal directory manipulation)
* **Build System:** EAS (Expo Application Services) Cloud Architecture

---

## ⚙️ System Architecture & Workflow

```text
[ User Gallery ] ──(Select Image)──> [ Expo Media Library Module ]
                                                │
                                        (Local Processing Cache)
                                                ▼
[ Device Storage ] <──(Save File)─── [ Compression Engine Runtime ]
```

### ⚙️ System Architecture & Workflow

* **Authorization Lifecycle:** The application dynamically requests native filesystem and media storage clearances upon launch.
* **Media Stream Isolation:** The user opens the device gallery via a secure native picker interface, isolating the file URI stream.
* **Local Compression Runtime:** The asset is processed directly within the application cache, optimizing pixel scaling and reducing data density.
* **File Pipeline Export:** The compiled asset is piped into the phone's native file system layout, writing the permanent artifact directly to a dedicated gallery album.

---

### 🚀 Development & Deployment Procedure

* **Workspace Initialization:** Set up the modular workspace layout utilizing the managed Expo framework template.
* **Native Environment Setup:** Formulated explicit security manifest declarations inside `app.json` alongside `metro.config.js` dependency routing.
* **UI Engine Implementation:** Engineered a highly responsive layout utilizing atomic Tailwind utility classes compiled for mobile architectures.
* **Asset Pipeline Integration:** Bound native media access hooks directly into the JavaScript engine core for asynchronous UI updates.
* **Production Compilation:** Transpiled target source manifests into a production-hardened standalone Android Package (`.apk`) using EAS cloud instances.

---
### Deployment Procedure

#### 1. Local Environment Setup & Installation
To clone and run the development server locally, execute the following commands in your terminal:

```bash
# Clone the repository
git clone <your-repository-url>

# Navigate into the project directory
cd TinyCompress

# Install the project dependencies
npm install
```
#### 2. Running the Project Locally
To boot up the Expo Go developer dashboard and test the application on a physical device or emulator:

```bash
# Start the local Expo development server
npx expo start
```
- Scan the QR code displayed in the terminal using your phone's camera (iOS) or the Expo Go app (Android) to open the interface.


#### 3. Production Compilation (EAS Cloud Build)
To build a standalone production-ready Android Package (`.apk`) via the Expo Application Services cloud dashboard:

```bash
# Install the EAS CLI globally if you haven't already
npm install -g eas-cli

# Log in to your Expo developer account
eas login

# Initialize the cloud build project configuration
eas project:init

# Trigger the production Android build pipeline
eas build --platform android --profile preview

Once compilation finishes, the CLI provides a downloadable .apk link which is also tracked on your Expo developer dashboard tracking portal.





### 🔮 Future Roadmap

* **Batch Asset Processing:** Queue and execute simultaneous multi-file array selections.
* **Video Compressing Pipeline:** Extend native module integrations to parse and compress heavily weighted `.mp4` and `.mov` media containers.
* **Granular Quantizer Controls:** Implement an interactive slider matching specific quality target scaling indices.