# TakeHealth FitDesk

Unified fitness, wellness, and organizational operating system for TakeHealth, built with React, TypeScript, Vite, Tailwind CSS, and Firebase.

## Local Development

```bash
npm install
npm run dev
```

To typecheck and build for production:

```bash
npm run lint
npm run build
```

## Publishing to GitHub

1. **Push your code to GitHub**
   - Use the **Save to GitHub** / GitHub export option in the workspace toolbar, or initialize and push manually:
     ```bash
     git init
     git add .
     git commit -m "Initial commit"
     git branch -M main
     git remote add origin https://github.com/<your-username>/<your-repo>.git
     git push -u origin main
     ```

2. **Publish live via GitHub Pages (included workflow)**
   - In your GitHub repository, open **Settings → Pages**.
   - Under **Build and deployment → Source**, select **GitHub Actions**.
   - Pushing to `main` automatically triggers `.github/workflows/deploy-pages.yml`, which typechecks, builds with the proper repository base path, and publishes your site.

3. **Authorize your GitHub Pages domain in Firebase**
   - In the Firebase Console, go to **Authentication → Settings → Authorized domains** and add `<your-username>.github.io` so Google Sign-In works on the published URL.
