# 🔐 CF-Worker-Password-Notes

A lightweight, serverless private note-taking application powered by **Cloudflare Workers** and **KV Storage**. 



## ✨ Features

- **Zero Cost**: Runs entirely on the Cloudflare Workers Free Tier.
- **Privacy First**: Notes are stored in KV namespaces. Access is granted only via a password.
- **Multi-Store**: Using a different password automatically creates a separate, isolated note store.
- **No Database Needed**: Leverages Cloudflare's global edge Key-Value store.
- **Responsive UI**: Built with Tailwind CSS, optimized for both desktop and mobile.

## 🚀 Deployment

### 1. Create a KV Namespace
1. Log in to your [Cloudflare Dashboard](https://dash.cloudflare.com/).
2. Navigate to **Workers & Pages** > **KV**.
3. Create a new namespace named `KV_NOTES`.

### 2. Deploy the Worker
1. Create a new Worker in the Cloudflare Dashboard.
2. Copy the code from `index.js` into the Worker editor.
3. Go to the **Settings** tab of your Worker.
4. Under **Variables** > **KV Namespace Bindings**, add a binding:
   - **Variable name**: `KV_NOTES`
   - **KV namespace**: Select the namespace you created in Step 1.
5. Click **Save and Deploy**.

## 🛠 Usage

1. Open your Worker URL (e.g., `https://your-worker.workers.dev`).
2. You will be prompted for a password.
3. **Important**: Remember your password! There is no "reset password" feature because the password *is* the key to your data.
4. If you enter a new password, a fresh blank list will be created.

## 🔒 Security Note
This project uses the password as a plain-text key prefix in the KV store for simplicity. For production use with highly sensitive data, it is recommended to wrap the code with HTTPS (enabled by default on Cloudflare) and consider adding a SHA-256 hash to the password before it reaches the KV store.

## 📄 License
MIT
